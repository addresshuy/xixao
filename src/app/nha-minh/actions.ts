"use server";

import { refresh } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { FAMILY_ERRORS } from "@/lib/family";
import { parseMoneyInput, parsePriceInput } from "@/lib/money";
import { pushAfter } from "@/lib/push-after";
import { createClient } from "@/lib/supabase/server";

export type FamilyState = { error?: string; ok?: string } | null;

const isUuid = (v: string) => /^[0-9a-f-]{36}$/.test(v);
const text = (v: FormDataEntryValue | null, max: number) => (typeof v === "string" ? v.trim().slice(0, max) || null : null);
/** Tiền: "2.000.000", "2tr", "500" (ngàn). Giá: "28" = 28.000đ. Sai → NaN. */
const money = (raw: FormDataEntryValue | null) => {
  const v = parseMoneyInput(String(raw ?? ""));
  return v === "invalid" ? Number.NaN : v;
};
const priceOf = (raw: FormDataEntryValue | null) => {
  const v = parsePriceInput(String(raw ?? ""));
  return v === "invalid" ? Number.NaN : v;
};

async function client() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) redirect("/dang-nhap");
  return { supabase, userId };
}

export async function makeInvite() {
  const { supabase } = await client();
  await supabase.rpc("create_family_invite");
  refresh();
}

export async function acceptInvite(formData: FormData) {
  const { supabase } = await client();
  const code = String(formData.get("ma") ?? "");
  const { data } = await supabase.rpc("accept_family_invite", { p_code: code });
  (await cookies()).delete("xx-nha");
  pushAfter();
  refresh();
  redirect(data === "ok" || data === "already" ? "/nha-minh?vao=1" : `/nha-minh?loi=${data ?? "gone"}`);
}

export async function setEdit(formData: FormData) {
  const { supabase } = await client();
  const child = String(formData.get("child") ?? "");
  if (isUuid(child)) await supabase.rpc("family_set_edit", { p_child: child, p_on: formData.get("on") === "1" });
  refresh();
}

/** Ba mẹ gỡ con, hoặc con rời Nhà mình. */
export async function leaveFamily(formData: FormData) {
  const { supabase, userId } = await client();
  const parent = String(formData.get("parent") ?? "");
  const child = String(formData.get("child") ?? "");
  if (isUuid(parent) && isUuid(child) && (parent === userId || child === userId))
    await supabase.from("family_links").delete().eq("parent_id", parent).eq("child_id", child);
  if (child === userId) redirect("/nha-minh");
  refresh();
}

export async function contribute(_prev: FamilyState, formData: FormData): Promise<FamilyState> {
  const { supabase } = await client();
  const parent = String(formData.get("parent") ?? "");
  const amount = money(formData.get("amount"));
  if (!isUuid(parent) || amount == null || Number.isNaN(amount) || amount < 1000) return { error: "Số tiền chưa đúng. Ví dụ: 2.000.000 hoặc 2tr." };
  const { data } = await supabase.rpc("family_contribute", { p_parent: parent, p_amount: amount, p_note: text(formData.get("note"), 80) });
  if (data !== "ok") return { error: FAMILY_ERRORS[String(data)] ?? "Chưa ghi được, bạn thử lại nhé." };
  pushAfter();
  refresh();
  return { ok: `Đã ghi ${amount.toLocaleString("vi-VN")}đ và báo cho ba mẹ. Nhớ chuyển khoản nhé.` };
}

export async function tickTask(formData: FormData) {
  const { supabase } = await client();
  const plot = String(formData.get("plot") ?? "");
  const key = String(formData.get("key") ?? "");
  if (isUuid(plot) && key) await supabase.rpc("family_tick_task", { p_plot: plot, p_key: key, p_done: formData.get("done") === "1" });
  refresh();
}

export async function addCost(_prev: FamilyState, formData: FormData): Promise<FamilyState> {
  const { supabase } = await client();
  const plot = String(formData.get("plot") ?? "");
  const amount = money(formData.get("amount"));
  if (!isUuid(plot) || amount == null || Number.isNaN(amount) || amount <= 0) return { error: "Số tiền chưa đúng." };
  const kind = String(formData.get("kind") ?? "khac");
  const { data } = await supabase.rpc("family_add_cost", { p_plot: plot, p_kind: kind, p_amount: amount, p_note: text(formData.get("note"), 80) });
  if (data !== "ok") return { error: "Ba mẹ chưa cho bạn sửa, hoặc số tiền chưa đúng." };
  refresh();
  return { ok: "Đã ghi khoản chi giùm ba mẹ." };
}

/** Con mở trang Đặt hàng nhà mình. */
export async function openShop(_prev: FamilyState, formData: FormData): Promise<FamilyState> {
  const { supabase } = await client();
  const parentRaw = String(formData.get("parent") ?? "");
  const items: { name: string; unit: string; price: number; plot_id?: string; seller?: string | null }[] = [];
  for (let i = 0; i < 12; i++) {
    // Thửa của nhà: chỉ lấy khi tick; món khác: lấy khi có tên
    if (formData.has(`plotkey_${i}`) && formData.get(`on_${i}`) !== "1") continue;
    const name = text(formData.get(`name_${i}`), 60);
    if (!name) continue;
    const priceRaw = priceOf(formData.get(`price_${i}`));
    if (priceRaw == null || Number.isNaN(priceRaw) || priceRaw < 1000) return { error: `Giá của “${name}” chưa đúng. Ví dụ 28 là 28.000đ.` };
    items.push({
      name,
      unit: text(formData.get(`unit_${i}`), 20) ?? "ký",
      price: priceRaw,
      plot_id: String(formData.get(`plotkey_${i}`) ?? "") || undefined,
      seller: text(formData.get(`seller_${i}`), 60),
    });
  }
  if (!items.length) return { error: FAMILY_ERRORS.items };
  const { data } = await supabase.rpc("open_family_shop", {
    p_parent: isUuid(parentRaw) ? parentRaw : null,
    p_title: text(formData.get("title"), 80),
    p_ship: String(formData.get("ship_date") ?? "") || null,
    p_pickup: text(formData.get("pickup"), 80),
    p_items: items,
  });
  const res = data as { id?: string; error?: string } | null;
  if (!res?.id) return { error: FAMILY_ERRORS[res?.error ?? ""] ?? "Chưa mở được trang, bạn thử lại nhé." };
  refresh();
  redirect(`/nha-minh/don?id=${res.id}&moi=1`);
}

export async function markPaid(formData: FormData) {
  const { supabase } = await client();
  const id = String(formData.get("id") ?? "");
  if (isUuid(id)) await supabase.rpc("family_order_paid", { p_id: id, p_paid: formData.get("paid") === "1" });
  refresh();
}

export async function setShopStatus(formData: FormData) {
  const { supabase } = await client();
  const id = String(formData.get("id") ?? "");
  if (isUuid(id)) await supabase.rpc("family_shop_status", { p_id: id, p_status: String(formData.get("status") ?? "") });
  pushAfter();
  refresh();
}
