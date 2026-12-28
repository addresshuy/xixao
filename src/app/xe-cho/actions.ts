"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { DELIVERY_ERRORS } from "@/lib/deliveries";
import { HAUL_ERRORS, HAUL_VEHICLES } from "@/lib/haul";
import { parseQtyInput } from "@/lib/market";
import { hasSlot, readSlot, slotLabel } from "@/lib/gio";
import { saveSlotRow } from "@/lib/gio-luu";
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
  // Đại lý đăng từ đơn bán: nối chuyến vào đơn để màn Giao hàng hiện người chở
  const sale = String(formData.get("sale") ?? "");
  if (isUuid(sale)) await supabase.rpc("link_sale_trip", { p_sale: sale, p_trip: res.id });
  // Nơi mua thuê xe đi lấy hàng: nối các đơn vào chuyến. Đơn vừa đổi thì bỏ tin vừa đăng, không để tin treo.
  const pickups = String(formData.get("giao") ?? "").split(",").filter(isUuid);
  if (pickups.length) {
    const replace = String(formData.get("thay") ?? "");
    const { data: plan } = await supabase.rpc("plan_delivery", { p_offers: pickups, p_name: null, p_phone: null, p_date: date, p_time: text(formData.get("trip_time"), 40), p_to: to, p_trip: res.id, p_replace: isUuid(replace) ? replace : null });
    const linked = plan as { id?: string; error?: string } | null;
    if (!linked?.id) {
      await supabase.rpc("cancel_haul_trip", { p_trip: res.id });
      return { error: DELIVERY_ERRORS[linked?.error ?? ""] ?? "Chưa đăng được, bạn thử lại nhé." };
    }
  }
  pushAfter();
  refresh();
  redirect(`/xe-cho/${res.id}?moi=1`);
}

/** Người có xe bấm Gọi / Zalo: chủ hàng nhận được tên, số và loại xe. Trả về mã cuộc gọi để hỏi "Nhận chở chưa?". */
export async function callTrip(tripId: string, channel: "call" | "zalo"): Promise<number | null> {
  if (!isUuid(tripId)) return null;
  const { supabase } = await client();
  const { data, error } = await supabase.rpc("call_trip", { p_trip: tripId, p_channel: channel });
  if (error) return null;
  pushAfter();
  return (data as number | null) ?? null;
}

/** Nhận chở rồi: ghi giá, ngày giờ hai bên vừa chốt qua điện thoại. */
export async function claimTrip(_prev: HaulState, formData: FormData): Promise<HaulState> {
  const { supabase, userId } = await client();
  const trip = String(formData.get("trip") ?? "");
  if (!isUuid(trip)) return { error: HAUL_ERRORS.not_open };
  const price = readPrice(formData.get("price"));
  if (price == null || price === "invalid") return { error: "Giá chưa đúng. Gõ 550 là 550 ngàn đồng." };
  const date = String(formData.get("trip_date") ?? "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { error: "Bạn chọn ngày chở nhé." };
  const slot = readSlot(formData);
  const { data } = await supabase.rpc("claim_trip", { p_trip: trip, p_price: price, p_date: date, p_time: slotLabel(slot), p_later: formData.get("pay") === "sau" });
  if (data !== "ok") return { error: HAUL_ERRORS[String(data)] ?? "Chưa lưu được, bạn thử lại nhé." };
  if (hasSlot(slot)) await saveSlotRow(supabase, userId, "trip", trip, slot);
  pushAfter();
  refresh();
  redirect(`/lich-cho?ngay=${date}&ghi=1`);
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
/** Chủ hàng báo giá, ngày xe ghi chưa đúng: tài xế ghi lại. */
export async function rejectClaim(formData: FormData) {
  await simple("reject_trip_claim", "p_bid", formData, "bid");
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
