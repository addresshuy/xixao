"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { addDays, todayVN } from "@/lib/constants";
import { dealError, type WeighMode } from "@/lib/deal";
import { marketCrop, parseQtyInput } from "@/lib/market";
import { parseMillions, parseMoneyInput, parsePriceInput } from "@/lib/money";
import { pushAfter } from "@/lib/push-after";
import { createClient } from "@/lib/supabase/server";

export type DealState = { error?: string; ok?: string } | null;

const isUuid = (s: string) => /^[0-9a-f-]{36}$/.test(s);
const isDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s);
const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const MAX_PHOTO = 1024 * 1024;

async function client() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) redirect("/dang-nhap");
  return { supabase, userId };
}

/** Bấm Gọi / Zalo về tin bán hoặc tin cần mua. Trả về id lượt gọi nếu nên hỏi "Chốt giá được chưa?". */
export async function callMarket(toId: string, ref: { listing?: string | null; request?: string | null }, channel: "call" | "zalo"): Promise<number | null> {
  if (!isUuid(toId)) return null;
  const { supabase } = await client();
  const { data } = await supabase.rpc("call_market", { p_to: toId, p_listing: ref.listing ?? null, p_request: ref.request ?? null, p_channel: channel });
  pushAfter();
  return data == null ? null : Number(data);
}

/** Trả lời sau khi gọi: chưa chốt (còn gọi lại) hoặc thôi không mua, không bán, không chở. */
export async function answerCall(contactId: number, outcome: "chua" | "khong"): Promise<boolean> {
  const { supabase } = await client();
  const { data } = await supabase.rpc("answer_call", { p_contact: contactId, p_outcome: outcome });
  refresh();
  return data === "ok";
}

/** Giá, số lượng, ngày, ai lo xe: dùng chung cho ghi mới, ghi lô ngoài app và sửa đơn. */
function readTerms(fd: FormData, minDate: string) {
  const price = parsePriceInput(str(fd, "price"));
  if (price == null || price === "invalid" || price < 100 || price > 10_000_000) return { error: "Giá chưa đúng. Ví dụ gõ 8,6 là 8.600đ một ký." };
  const qty = parseQtyInput(str(fd, "quantity"), fd.get("qty_unit") === "tan");
  if (qty == null || qty === "invalid") return { error: "Số lượng chưa đúng. Ví dụ chọn tấn rồi gõ 2." };
  const date = str(fd, "pickup_date");
  if (!isDate(date) || date < minDate || date > addDays(todayVN(), 365)) return { error: "Bạn chọn lại ngày tới cân nhé." };
  const truck = str(fd, "truck");
  if (truck !== "buyer" && truck !== "farmer") return { error: "Bạn chọn ai lo xe chở nhé." };
  return { price, qty, date, truck };
}

function readDeposit(fd: FormData) {
  if (fd.get("has_deposit") !== "1") return { deposit: null, method: null };
  const deposit = parseMillions(str(fd, "deposit"));
  if (deposit == null || deposit === "invalid" || deposit < 1000) return { error: "Tiền cọc chưa đúng. Ví dụ gõ 2 là 2 triệu." };
  return { deposit, method: fd.get("deposit_method") === "chuyen_khoan" ? "chuyen_khoan" : "tien_mat" };
}

/** Ghi giá đã chốt qua điện thoại, báo bên kia bấm "Đúng rồi". */
export async function recordDeal(_prev: DealState, fd: FormData): Promise<DealState> {
  const { supabase } = await client();
  const listing = str(fd, "listing_id");
  const request = str(fd, "request_id");
  const other = str(fd, "other_id");
  if (!isUuid(other) || isUuid(listing) === isUuid(request)) return { error: dealError("not_open") };
  const t = readTerms(fd, todayVN());
  if ("error" in t) return { error: t.error };
  const c = readDeposit(fd);
  if ("error" in c) return { error: c.error };
  const { data } = await supabase.rpc("record_deal", {
    p_listing: isUuid(listing) ? listing : null,
    p_request: isUuid(request) ? request : null,
    p_other: other,
    p_price: t.price,
    p_qty: t.qty,
    p_date: t.date,
    p_truck: t.truck,
    p_deposit: c.deposit,
    p_method: c.method,
  });
  const res = data as { id?: string; error?: string } | null;
  if (!res?.id) return { error: dealError(res?.error) };
  pushAfter();
  refresh();
  redirect(`/cho/don/${res.id}?ghi=1`);
}

/** Thương lái ghi lô mua ngoài app. */
export async function recordOffDeal(_prev: DealState, fd: FormData): Promise<DealState> {
  const { supabase } = await client();
  const name = str(fd, "off_name").slice(0, 60);
  if (name.length < 2) return { error: "Bạn ghi mua của ai nhé." };
  const phone = str(fd, "off_phone").replace(/[\s.-]/g, "").replace(/^\+?84/, "0");
  if (phone && !/^0\d{9}$/.test(phone)) return { error: "Số điện thoại cần đủ 10 số, bắt đầu bằng 0." };
  const crop = marketCrop(str(fd, "crop"));
  const label = crop?.value === "khac" ? str(fd, "crop_other").slice(0, 60) : crop?.label;
  if (!crop || !label) return { error: "Bạn chọn loại nông sản nhé." };
  const t = readTerms(fd, todayVN(-60));
  if ("error" in t) return { error: t.error };
  const c = readDeposit(fd);
  if ("error" in c) return { error: c.error };
  const { data } = await supabase.rpc("record_off_deal", {
    p_name: name, p_phone: phone || null, p_crop: crop.value, p_label: label, p_price: t.price, p_qty: t.qty, p_date: t.date, p_truck: t.truck,
    p_deposit: c.deposit, p_method: c.method,
  });
  const res = data as { id?: string; error?: string } | null;
  if (!res?.id) return { error: dealError(res?.error) };
  refresh();
  redirect(`/cho/don/${res.id}`);
}

/** Sửa giá, số lượng, ngày, ai lo xe khi chưa cân. */
export async function editDeal(_prev: DealState, fd: FormData): Promise<DealState> {
  const { supabase } = await client();
  const id = str(fd, "offer_id");
  if (!isUuid(id)) return { error: dealError("not_yours") };
  const t = readTerms(fd, todayVN(-60));
  if ("error" in t) return { error: t.error };
  const { data } = await supabase.rpc("edit_deal", { p_offer: id, p_price: t.price, p_qty: t.qty, p_date: t.date, p_truck: t.truck });
  if (data !== "ok") return { error: dealError(data) };
  pushAfter();
  refresh();
  redirect(`/cho/don/${id}?ghi=1`);
}

/** Các nút một chạm trên đơn. */
export async function dealAct(fd: FormData) {
  const { supabase } = await client();
  const id = str(fd, "id");
  if (!isUuid(id)) return;
  const act = str(fd, "act");
  if (act === "dung") await supabase.rpc("confirm_deal", { p_offer: id, p_ok: true });
  else if (act === "khong") await supabase.rpc("confirm_deal", { p_offer: id, p_ok: false });
  else if (act === "can-dung") await supabase.rpc("confirm_weigh", { p_offer: id, p_ok: true });
  else if (act === "can-sai") await supabase.rpc("confirm_weigh", { p_offer: id, p_ok: false, p_note: str(fd, "note") || null });
  else if (act === "mo-can") await supabase.rpc("reopen_weigh", { p_offer: id });
  else if (act === "giao-xong") await supabase.rpc("complete_offer", { p_offer: id });
  else if (act === "huy") await supabase.rpc("cancel_offer", { p_offer: id });
  else if (act === "nhan-du") await supabase.rpc("confirm_payment", { p_payment: id, p_ok: true });
  else if (act === "chua-nhan") await supabase.rpc("confirm_payment", { p_payment: id, p_ok: false });
  else if (act === "bo-tien") await supabase.rpc("cancel_payment", { p_payment: id });
  else return;
  pushAfter();
  refresh();
}

/** Người nhận ghi số tiền thật khi khác số bên trả báo. */
export async function confirmOtherAmount(_prev: DealState, fd: FormData): Promise<DealState> {
  const { supabase } = await client();
  const id = str(fd, "id");
  const n = parseMillions(str(fd, "amount"));
  if (n == null || n === "invalid" || n <= 0) return { error: "Số tiền chưa đúng. Ví dụ gõ 4,5 là 4 triệu rưỡi." };
  const { data } = await supabase.rpc("confirm_payment", { p_payment: id, p_ok: true, p_amount: n });
  if (data !== "ok") return { error: dealError(data) };
  pushAfter();
  refresh();
  return { ok: "Đã ghi" };
}

export type WeighOp = { op: "add" | "them" | "sua" | "bo"; op_id: string; id: string; pos?: number; kg?: number; bags?: number; gross?: number; tare?: number; label?: number };

/** Gửi các lần cân đang giữ trên máy lên. Gửi lại không bị trùng. */
export async function syncWeigh(offerId: string, mode: WeighMode, ops: WeighOp[]): Promise<string> {
  if (!isUuid(offerId)) return "not_yours";
  const { supabase } = await client();
  const { data, error } = await supabase.rpc("weigh_ops", { p_offer: offerId, p_mode: mode, p_ops: ops.slice(0, 200) });
  if (error) return error.code?.startsWith("22") || error.code?.startsWith("23") ? "bad" : "mang";
  return String(data);
}

/** Cân xong: máy chủ cộng lại, tính tiền, gửi bên kia xác nhận. */
export async function finishWeigh(offerId: string, tarePer: number | null): Promise<string> {
  if (!isUuid(offerId)) return "not_yours";
  const { supabase } = await client();
  const { data, error } = await supabase.rpc("finish_weigh", { p_offer: offerId, p_tare_per: tarePer });
  if (error) return "mang";
  if (data === "ok") pushAfter();
  return String(data);
}

/** Ghi một lần trả tiền (bên mua) hoặc nhận tiền (bên bán), kèm ảnh nếu có. */
export async function addPayment(_prev: DealState, fd: FormData): Promise<DealState> {
  const { supabase } = await client();
  const id = str(fd, "offer_id");
  if (!isUuid(id)) return { error: dealError("not_yours") };
  const amount = parseMillions(str(fd, "amount"));
  if (amount == null || amount === "invalid" || amount < 1000) return { error: "Số tiền chưa đúng. Ví dụ gõ 5 là 5 triệu." };
  const method = str(fd, "method");
  if (method !== "tien_mat" && method !== "chuyen_khoan") return { error: "Bạn chọn trả tiền mặt hay chuyển khoản nhé." };
  const date = str(fd, "paid_on");
  if (!isDate(date) || date > todayVN()) return { error: "Ngày trả phải từ hôm nay trở về trước." };
  const photos: string[] = [];
  const files = fd.getAll("photos").filter((f): f is File => f instanceof File && f.size > 0).slice(0, 3);
  for (const f of files) {
    const path = `${id}/${crypto.randomUUID()}.jpg`;
    const { error } =
      f.size > MAX_PHOTO || !["image/jpeg", "image/webp", "image/png"].includes(f.type)
        ? { error: true }
        : await supabase.storage.from("receipts").upload(path, f, { contentType: f.type, upsert: false });
    if (error) return { error: "Ảnh chưa gửi được. Bạn thử lại, hoặc bỏ ảnh ra rồi ghi." };
    photos.push(path);
  }
  const { data } = await supabase.rpc("add_payment", { p_offer: id, p_amount: amount, p_method: method, p_date: date, p_photos: photos });
  if (data !== "ok") return { error: dealError(data) };
  const due = str(fd, "pay_due");
  if (isDate(due)) await supabase.rpc("set_pay_due", { p_offer: id, p_date: due });
  pushAfter();
  refresh();
  redirect(`/cho/don/${id}`);
}

export async function setPayDue(fd: FormData) {
  const { supabase } = await client();
  const id = str(fd, "id");
  const date = str(fd, "pay_due");
  if (isUuid(id)) await supabase.rpc("set_pay_due", { p_offer: id, p_date: isDate(date) ? date : null });
  refresh();
}

/** Thương lái ghi tiền xe, bốc xếp của lô này: thay số cũ, chỉ mình họ thấy. */
export async function saveCosts(_prev: DealState, fd: FormData): Promise<DealState> {
  const { supabase, userId } = await client();
  const id = str(fd, "offer_id");
  if (!isUuid(id)) return { error: dealError("not_yours") };
  const { data: own } = await supabase.from("produce_offers").select("id").eq("id", id).eq("buyer_id", userId).maybeSingle();
  if (!own) return { error: dealError("not_yours") };
  const rows: { owner_id: string; dir: "chi"; kind: string; amount: number; ref: string; spent_on: string }[] = [];
  for (const kind of ["xe_cho", "boc_xep"] as const) {
    const n = parseMoneyInput(str(fd, kind));
    if (n === "invalid") return { error: "Tiền chưa đúng. Ví dụ gõ 500 là 500 ngàn." };
    if (n) rows.push({ owner_id: userId, dir: "chi", kind, amount: n, ref: id, spent_on: todayVN() });
  }
  const { data: old } = await supabase.from("money_entries").select("id").eq("owner_id", userId).eq("ref", id).in("kind", ["xe_cho", "boc_xep"]);
  if (rows.length) {
    const { error } = await supabase.from("money_entries").insert(rows);
    if (error) return { error: dealError(null) };
  }
  if (old?.length) await supabase.from("money_entries").delete().in("id", old.map((x) => x.id));
  refresh();
  return { ok: "Đã ghi vào sổ của bạn." };
}
