"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { HAUL_ERRORS, HAUL_VEHICLES } from "@/lib/haul";
import { parseQtyInput } from "@/lib/market";
import { parseMoneyInput } from "@/lib/money";
import { pushAfter } from "@/lib/push-after";
import { createClient } from "@/lib/supabase/server";

export type HaulState = { error?: string; ok?: string } | null;

const text = (v: FormDataEntryValue | null, max: number) => (typeof v === "string" ? v.trim().slice(0, max) || null : null);
const isUuid = (s: string) => /^[0-9a-f-]{36}$/.test(s);

async function client() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) redirect("/dang-nhap");
  return { supabase, userId };
}

/** Tiền gõ như cách nói: "500" / "500 ngàn" = 500.000đ, "1tr2" hay "1,2tr" = 1.200.000đ. */
function readPrice(raw: FormDataEntryValue | null): number | null | "invalid" {
  const s = String(raw ?? "").trim().toLowerCase().replace(/^(\d+)tr(\d)$/, "$1,$2tr");
  const n = parseMoneyInput(s);
  if (n === "invalid" || n == null) return n;
  return n < 1000 || n > 1_000_000_000 ? "invalid" : n;
}

/** Đăng chuyến cần xe chở. */
export async function postTrip(_prev: HaulState, formData: FormData): Promise<HaulState> {
  const { supabase } = await client();
  const goods = text(formData.get("goods"), 80);
  const from = text(formData.get("from_place"), 120);
  const to = text(formData.get("to_place"), 120);
  if (!goods) return { error: "Bạn ghi hàng gì nhé (VD: Khoai lang 24 bao)." };
  if (!from || !to) return { error: "Bạn ghi chỗ lấy hàng và chỗ giao hàng nhé." };
  const date = String(formData.get("trip_date") ?? "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { error: HAUL_ERRORS.bad_date };
  const qty = parseQtyInput(String(formData.get("quantity") ?? ""));
  if (qty === "invalid") return { error: "Số lượng chưa đúng. Ví dụ: 500 hoặc 1,2 tấn." };
  const price = readPrice(formData.get("price"));
  if (price === "invalid") return { error: "Giá chưa đúng. Ví dụ: 500 ngàn hoặc 1tr2." };
  const listing = String(formData.get("listing") ?? "");
  const { data } = await supabase.rpc("post_haul_trip", {
    p_listing: isUuid(listing) ? listing : null,
    p_goods: goods,
    p_qty: qty,
    p_from: from,
    p_to: to,
    p_date: date,
    p_time: text(formData.get("trip_time"), 40),
    p_helper: formData.get("need_helper") === "on",
    p_cover: formData.get("need_cover") === "on",
    p_price: price,
    p_note: text(formData.get("note"), 500),
  });
  const res = data as { id?: string; error?: string } | null;
  if (!res?.id) return { error: HAUL_ERRORS[res?.error ?? ""] ?? "Chưa đăng được, bạn thử lại nhé." };
  pushAfter();
  redirect(`/xe-cho/${res.id}?moi=1`);
}

/** Người có xe: "Tôi chở được" kèm giá đề nghị. */
export async function bidTrip(_prev: HaulState, formData: FormData): Promise<HaulState> {
  const { supabase } = await client();
  const trip = String(formData.get("trip") ?? "");
  if (!isUuid(trip)) return { error: HAUL_ERRORS.not_open };
  const price = readPrice(formData.get("price"));
  if (price === "invalid") return { error: "Giá chưa đúng. Ví dụ: 500 ngàn hoặc 1tr2." };
  const { data } = await supabase.rpc("bid_haul_trip", { p_trip: trip, p_price: price, p_note: text(formData.get("note"), 200) });
  if (data !== "ok") return { error: HAUL_ERRORS[String(data)] ?? "Chưa gửi được, bạn thử lại nhé." };
  pushAfter();
  refresh();
  return { ok: "Đã báo chủ hàng. Họ gọi hỏi bạn, hẹn xe bạn thì app báo ngay." };
}

async function simple(fn: string, arg: string, formData: FormData, key: string) {
  const { supabase } = await client();
  const id = String(formData.get(key) ?? "");
  if (isUuid(id)) await supabase.rpc(fn, { [arg]: id });
  pushAfter();
  refresh();
}

export async function withdrawBid(formData: FormData) {
  await simple("withdraw_haul_bid", "p_trip", formData, "trip");
}
export async function chooseBid(formData: FormData) {
  await simple("choose_haul_bid", "p_bid", formData, "bid");
}
/** Chủ hàng đã có xe ngoài app: đóng chuyến, báo các xe đã hỏi. */
export async function closeTrip(formData: FormData) {
  await simple("close_haul_trip", "p_trip", formData, "trip");
}
export async function finishTrip(formData: FormData) {
  await simple("finish_haul_trip", "p_trip", formData, "trip");
}
export async function cancelTrip(formData: FormData) {
  await simple("cancel_haul_trip", "p_trip", formData, "trip");
}

export async function rateTrip(formData: FormData) {
  const { supabase, userId } = await client();
  const id = String(formData.get("trip") ?? "");
  const to = String(formData.get("to_id") ?? "");
  const stars = Number.parseInt(String(formData.get("stars") ?? ""), 10);
  if (!isUuid(id) || !isUuid(to) || !(stars >= 1 && stars <= 5)) return;
  const { data: existing } = await supabase.from("ratings").select("id").eq("trip_id", id).eq("from_id", userId).eq("to_id", to).maybeSingle();
  if (existing) await supabase.from("ratings").update({ stars }).eq("id", existing.id);
  else await supabase.from("ratings").insert({ trip_id: id, from_id: userId, to_id: to, stars });
  refresh();
}

/** Lưu hồ sơ xe: loại xe, chở tối đa, chạy trong bao xa, phụ bốc, bạt, giấy phép. */
export async function saveHauler(_prev: HaulState, formData: FormData): Promise<HaulState> {
  const { supabase, userId } = await client();
  const on = formData.get("haul_on") === "on";
  const vehicle = String(formData.get("haul_vehicle") ?? "");
  if (on && !HAUL_VEHICLES.some((v) => v.value === vehicle)) return { error: "Bạn chọn loại xe nhé." };
  const cap = parseQtyInput(String(formData.get("capacity") ?? ""));
  if (cap === "invalid" || (cap != null && (cap < 50 || cap > 40000))) return { error: "Chở tối đa chưa đúng. Ví dụ: 800 hoặc 1,5 tấn." };
  const radius = Number.parseInt(String(formData.get("radius") ?? "20"), 10);
  if (!(radius >= 1 && radius <= 200)) return { error: "Chạy trong bao nhiêu cây số? Từ 1 tới 200." };
  const { error } = await supabase
    .from("profiles")
    .update({
      haul_on: on,
      haul_vehicle: HAUL_VEHICLES.some((v) => v.value === vehicle) ? vehicle : null,
      haul_capacity_kg: cap == null ? null : Math.round(cap),
      haul_radius_km: radius,
      haul_helper: formData.get("haul_helper") === "on",
      haul_cover: formData.get("haul_cover") === "on",
      haul_permit: formData.get("haul_permit") === "on",
    })
    .eq("id", userId);
  if (error) return { error: "Chưa lưu được, bạn thử lại nhé." };
  refresh();
  return { ok: on ? "Đã lưu. Có chuyến hàng quanh bạn thì app báo ngay." : "Đã lưu. Bạn đang tắt nhận chở hàng." };
}
