"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { parseMoneyInput } from "@/lib/money";
import { pushAfter } from "@/lib/push-after";
import { createClient } from "@/lib/supabase/server";
import { joinPack } from "@/lib/supply-groups";
import { cleanSupply, readCrops, type SupplyInput } from "@/lib/supplies";

export type ShopState = { error?: string; ok?: string } | null;

const text = (v: FormDataEntryValue | null, max: number) => (typeof v === "string" ? v.trim().slice(0, max) || null : null);
const isUuid = (v: unknown): v is string => typeof v === "string" && /^[0-9a-f-]{36}$/.test(v);
const isImage = (f: FormDataEntryValue | null, max: number): f is File => typeof f === "object" && f !== null && f.size > 0 && f.size <= max && ["image/jpeg", "image/webp", "image/png"].includes(f.type);
type Db = Awaited<ReturnType<typeof createClient>>;

async function dealer() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) redirect("/dang-nhap");
  const { data: p } = await supabase.from("profiles").select("role, is_banned").eq("id", userId).single();
  if (p?.is_banned) redirect("/bi-khoa");
  return { supabase, userId, ok: p?.role === "dealer" };
}

/** Tải hình lên thư mục của mình. `tag`: dấu của hình gốc, để lần sau gửi lại file cũ thì khỏi tải lại. */
async function upload(supabase: Db, bucket: string, userId: string, file: File, tag = "") {
  const path = `${userId}/${crypto.randomUUID()}${tag ? `-${tag}` : ""}.jpg`;
  const { error } = await supabase.storage.from(bucket).upload(path, file, { contentType: file.type, upsert: false });
  return error ? null : path;
}

export async function saveShop(_prev: ShopState, fd: FormData): Promise<ShopState> {
  const { supabase, userId, ok } = await dealer();
  if (!ok) return { error: "Chỉ tài khoản đại lý mới có cửa hàng." };
  const row = {
    address: text(fd.get("address"), 160),
    hours: text(fd.get("hours"), 60),
    delivers: fd.get("delivers") === "1",
    credit: fd.get("credit") === "1",
    updated_at: new Date().toISOString(),
  };
  const { data, error } = await supabase.from("shops").update(row).eq("owner_id", userId).select("owner_id");
  if (error) return { error: "Chưa lưu được. Bạn thử lại nhé." };
  if (!data.length) {
    const { error: e2 } = await supabase.from("shops").insert({ owner_id: userId, ...row });
    if (e2) return { error: "Chưa lưu được. Bạn thử lại nhé." };
  }
  redirect("/cua-hang");
}

const LICENSE_ERRORS: Record<string, string> = {
  not_dealer: "Chỉ tài khoản đại lý mới gửi giấy được.",
  no_photo: "Bạn chụp giấy giúp mình nhé.",
  no_number: "Bạn ghi số giấy nhé.",
  expired: "Ngày hết hạn phải từ hôm nay trở đi.",
};

export async function sendLicense(_prev: ShopState, fd: FormData): Promise<ShopState> {
  const { supabase, userId, ok } = await dealer();
  if (!ok) return { error: LICENSE_ERRORS.not_dealer };
  const no = text(fd.get("license_no"), 60);
  const until = String(fd.get("license_until") ?? "");
  if (!no) return { error: LICENSE_ERRORS.no_number };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(until)) return { error: "Bạn chọn ngày giấy hết hạn nhé." };
  const photo = fd.get("photo");
  if (!isImage(photo, 2 * 1024 * 1024)) return { error: LICENSE_ERRORS.no_photo };
  const { data: old } = await supabase.from("shop_papers").select("license_photo").eq("owner_id", userId).maybeSingle();
  const path = await upload(supabase, "licenses", userId, photo);
  if (!path) return { error: "Chưa gửi được ảnh. Bạn thử lại nhé." };
  const { data, error } = await supabase.rpc("submit_shop_license", { p_no: no, p_photo: path, p_until: until });
  if (error || data !== "ok") {
    await supabase.storage.from("licenses").remove([path]);
    return { error: LICENSE_ERRORS[data as string] ?? "Chưa gửi được. Bạn thử lại nhé." };
  }
  if (old?.license_photo) await supabase.storage.from("licenses").remove([old.license_photo]);
  pushAfter();
  refresh();
  return { ok: "Đã gửi. Quản trị viên coi giấy xong là app báo bạn." };
}

const saveError = (e: { code?: string; message: string }) =>
  e.code === "23505" ? "Mã hàng này đã dùng cho món khác." : /supply_limit/.test(e.message) ? "Mỗi cửa hàng đăng tối đa 1.000 món." : "Chưa lưu được. Bạn thử lại nhé.";

/** Thêm hoặc sửa một món. */
export async function saveProduct(_prev: ShopState, fd: FormData): Promise<ShopState> {
  const { supabase, userId, ok } = await dealer();
  if (!ok) return { error: "Chỉ tài khoản đại lý mới đăng hàng được." };
  const id = fd.get("id");
  const price = parseMoneyInput(String(fd.get("price") ?? ""));
  if (price === "invalid") return { error: "Giá chưa đúng. Ví dụ gõ 610 rồi chọn Ngàn." };
  const res = cleanSupply({
    kind: String(fd.get("kind") ?? ""),
    grp: String(fd.get("grp") ?? ""),
    code: text(fd.get("code"), 40),
    name: String(fd.get("name") ?? ""),
    pack: joinPack(String(fd.get("unit") ?? "").slice(0, 20), String(fd.get("size") ?? "").slice(0, 40)),
    price,
    uses: text(fd.get("uses"), 600),
    crops: [...fd.getAll("crops").map(String), ...readCrops(String(fd.get("crops_other") ?? ""))],
    in_stock: fd.get("in_stock") !== "0",
  });
  if ("error" in res) return { error: res.error };
  const file = fd.get("photo");
  const photo = isImage(file, 1024 * 1024) ? await upload(supabase, "supplies", userId, file) : null;
  if (file && !photo) return { error: "Chưa gửi được hình. Bạn chụp lại thử nhé." };
  let old: { photo: string | null } | null = null;
  if (isUuid(id)) {
    old = (await supabase.from("supply_products").select("photo").eq("id", id).eq("owner_id", userId).maybeSingle()).data;
    if (!old) return { error: "Không tìm thấy món này." };
  }
  const drop = fd.get("drop_photo") === "1";
  const row = { ...res.ok, ...(photo ? { photo } : drop ? { photo: null } : {}) };
  const { error } = isUuid(id)
    ? await supabase.from("supply_products").update(row).eq("id", id).eq("owner_id", userId)
    : await supabase.from("supply_products").insert({ ...row, owner_id: userId });
  if (error) {
    if (photo) await supabase.storage.from("supplies").remove([photo]);
    return { error: saveError(error) };
  }
  if (isUuid(id)) await supabase.rpc("confirm_supply_prices", { p_ids: [id] });
  if (old?.photo && (photo || drop)) await supabase.storage.from("supplies").remove([old.photo]);
  redirect(`/cua-hang?loai=${res.ok.kind}&xong=${res.moved ? "thuoc" : isUuid(id) ? "sua" : "them"}`);
}

export async function deleteProduct(fd: FormData) {
  const { supabase, userId } = await dealer();
  const id = fd.get("id");
  if (!isUuid(id)) return;
  const { data } = await supabase.from("supply_products").delete().eq("id", id).eq("owner_id", userId).select("photo, kind");
  if (data?.[0]?.photo) await supabase.storage.from("supplies").remove([data[0].photo]);
  redirect(`/cua-hang?xong=xoa${data?.[0] ? `&loai=${data[0].kind}` : ""}`);
}

/** Sửa nhanh giá hoặc còn / hết ngay trên danh sách. */
export async function quickUpdate(id: string, change: { price?: string; in_stock?: boolean }): Promise<{ error?: string }> {
  const { supabase, userId } = await dealer();
  if (!isUuid(id)) return { error: "Không tìm thấy món này." };
  const row: { price?: number | null; in_stock?: boolean } = {};
  if (typeof change.price === "string") {
    const p = parseMoneyInput(change.price);
    if (p === "invalid" || (p != null && p < 500)) return { error: "Giá chưa đúng." };
    row.price = p;
  }
  if (typeof change.in_stock === "boolean") row.in_stock = change.in_stock;
  if (!Object.keys(row).length) return {};
  const { data, error } = await supabase.from("supply_products").update(row).eq("id", id).eq("owner_id", userId).select("id");
  if (error || !data.length) return { error: "Chưa lưu được. Bạn thử lại nhé." };
  if ("price" in row) await supabase.rpc("confirm_supply_prices", { p_ids: [id] });
  refresh();
  return {};
}

export async function confirmPrices() {
  const { supabase } = await dealer();
  await supabase.rpc("confirm_supply_prices");
  refresh();
}

export type ImportRow = { line: number; id: string | null; data: SupplyInput; tag?: string };

/**
 * Lưu một đợt món từ bảng tính (tối đa 10 món, hình kèm theo tên `photo-<số dòng>`).
 * Trả về mã món của từng dòng (để nhập kho) và các dòng chưa lưu được kèm lý do.
 */
export async function importRows(fd: FormData): Promise<{ saved: { line: number; id: string }[]; failed: { line: number; error: string }[] }> {
  const { supabase, userId, ok } = await dealer();
  let rows: ImportRow[] = [];
  try {
    const raw: unknown = JSON.parse(String(fd.get("rows") ?? "[]"));
    if (Array.isArray(raw)) rows = raw.slice(0, 10) as ImportRow[];
  } catch {}
  if (!ok) return { saved: [], failed: rows.map((r) => ({ line: r.line, error: "Chỉ tài khoản đại lý mới đăng hàng được." })) };
  const ids = rows.map((r) => r.id).filter(isUuid);
  const { data: olds } = ids.length ? await supabase.from("supply_products").select("id, photo").eq("owner_id", userId).in("id", ids) : { data: [] };
  const oldPhoto = new Map((olds ?? []).map((o) => [o.id as string, o.photo as string | null]));

  const results = await Promise.all(
    rows.map(async (r): Promise<{ line: number; error?: string; id?: string }> => {
      const line = Number(r?.line) || 0;
      const res = cleanSupply(r?.data ?? {});
      if ("error" in res) return { line, error: res.error };
      if (r.id != null && !oldPhoto.has(r.id)) return { line, error: "Món này không còn trong cửa hàng." };
      const file = fd.get(`photo-${line}`);
      const tag = /^[0-9a-f]{16}$/.test(r.tag ?? "") ? r.tag : "";
      const photo = isImage(file, 1024 * 1024) ? await upload(supabase, "supplies", userId, file, tag) : null;
      const row = { ...res.ok, ...(photo ? { photo } : {}) };
      const { data, error } = r.id
        ? await supabase.from("supply_products").update(row).eq("id", r.id).eq("owner_id", userId).select("id")
        : await supabase.from("supply_products").insert({ ...row, owner_id: userId }).select("id");
      if (error || !data?.length) {
        if (photo) await supabase.storage.from("supplies").remove([photo]);
        return { line, error: error ? saveError(error) : "Chưa lưu được." };
      }
      const before = r.id ? oldPhoto.get(r.id) : null;
      if (photo && before) await supabase.storage.from("supplies").remove([before]);
      return { line, id: data[0].id as string, ...(file && !photo ? { error: "Đã lưu món, nhưng hình chưa gửi được." } : {}) };
    }),
  );
  const done = results.map((r) => r.id).filter(isUuid);
  if (done.length) await supabase.rpc("confirm_supply_prices", { p_ids: done });
  return { saved: results.flatMap((r) => (r.id ? [{ line: r.line, id: r.id }] : [])), failed: results.filter((r) => r.error).map((r) => ({ line: r.line, error: r.error! })) };
}

/** Sau khi gửi hết bảng: món không có trong bảng thì đánh dấu hết hàng (nếu đại lý chọn), nhớ link Google Sheet. */
export async function finishImport(o: { missing: string[]; sheet: string | null }) {
  const { supabase, userId } = await dealer();
  const ids = (Array.isArray(o.missing) ? o.missing : []).filter(isUuid).slice(0, 1000);
  for (let i = 0; i < ids.length; i += 100) await supabase.from("supply_products").update({ in_stock: false }).eq("owner_id", userId).in("id", ids.slice(i, i + 100));
  if (o.sheet && /^[A-Za-z0-9_-]{20,100}$/.test(o.sheet)) await supabase.rpc("set_shop_sheet", { p_sheet: o.sheet });
  refresh();
}

export type StockRow = { id: string; add: number; cost: number | null; count: number | null };

/** Nhập kho hoặc đếm lại một lượt. `key` do máy của đại lý tạo: gửi lại cùng `key` thì không cộng hai lần. */
export async function receiveStock(o: { key: string; rows: StockRow[]; note: string | null; spend: boolean }): Promise<{ error?: string }> {
  const { supabase, ok } = await dealer();
  if (!ok) return { error: "Chỉ tài khoản đại lý mới có kho hàng." };
  const n = (v: unknown, max: number) => (typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= max ? v : null);
  const rows = (Array.isArray(o.rows) ? o.rows : []).slice(0, 1000).flatMap((r) => {
    const add = n(r?.add, 1_000_000) ?? 0, count = n(r?.count, 1_000_000), cost = n(r?.cost, 2_000_000_000);
    return isUuid(r?.id) && (add > 0 || count != null) ? [{ id: r.id, add, count, cost: cost == null ? null : Math.round(cost) }] : [];
  });
  if (!isUuid(o.key) || !rows.length) return { error: "Bạn ghi số lượng nhập nhé." };
  const { data, error } = await supabase.rpc("receive_stock", { p_key: o.key, p_rows: rows, p_on: null, p_note: typeof o.note === "string" ? o.note : null, p_spend: o.spend === true });
  if (error || (data !== "ok" && data !== "done")) return { error: "Chưa nhập kho được. Bạn thử lại nhé." };
  refresh();
  return {};
}

export async function undoReceive(fd: FormData) {
  const { supabase } = await dealer();
  const id = fd.get("batch");
  if (isUuid(id)) await supabase.rpc("undo_receive", { p_batch: id });
  refresh();
}
