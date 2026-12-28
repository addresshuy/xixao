/** Chuyến đưa hàng về: người của mình đi lấy, thuê xe trên app, hoặc chủ ruộng chở tới (migration 0035). */
import type { SupabaseClient } from "@supabase/supabase-js";
import { buyerHasTruck, type Deal } from "./deal";
import { formatQty } from "./market";

type Driver = { full_name: string | null; phone: string | null };
export type DeliveryTrip = { id: string; status: string; agreed_price: number | null; quantity_kg: number | null; driver: Driver | null };
export type Delivery = {
  id: string;
  buyer_id: string;
  kind: "nha" | "thue";
  driver_name: string | null;
  driver_phone: string | null;
  driver_id: string | null;
  trip_id: string | null;
  ship_date: string;
  ship_time: string | null;
  to_place: string | null;
  state: "cho" | "dang" | "toi" | "huy";
  arrived_at: string | null;
  trip: DeliveryTrip | null;
  buyer: Driver | null;
};
export type Stop = {
  offer: string;
  label: string;
  kg: number;
  date: string;
  name: string;
  phone: string | null;
  place: string | null;
  lat: number | null;
  lng: number | null;
  picked: boolean;
  weighed: boolean;
};

export const DELIVERY_COLUMNS = `id, buyer_id, kind, driver_name, driver_phone, driver_id, trip_id, ship_date, ship_time, to_place, state, arrived_at,
 trip:haul_trips(id, status, agreed_price, quantity_kg, driver:profiles!haul_trips_driver_id_fkey(full_name, phone)), buyer:profiles!deliveries_buyer_id_fkey(full_name, phone)`;

export const DELIVERY_STATES: Record<Delivery["state"], { label: string; cls: string }> = {
  cho: { label: "Chưa đi lấy", cls: "bg-amber-100 text-amber-900" },
  dang: { label: "Đang chở về", cls: "bg-green-100 text-green-900" },
  toi: { label: "Đã tới nơi", cls: "bg-mint text-brand-dark" },
  huy: { label: "Đã bỏ", cls: "bg-stone-100 text-stone-700" },
};
/** Thuê xe mà chưa ai nhận thì nói là đang tìm xe. */
export const deliveryState = (d: Pick<Delivery, "state" | "trip">) =>
  d.state === "cho" && d.trip?.status === "open" ? { label: "Đang tìm xe", cls: "bg-amber-100 text-amber-900" } : DELIVERY_STATES[d.state];

/** Ai chở: tên và số, từ người được giao hoặc xe đã chốt trên app. */
export function deliveryDriver(d: Pick<Delivery, "driver_name" | "driver_phone" | "trip">) {
  if (d.driver_name) return { name: d.driver_name, phone: d.driver_phone };
  return d.trip?.driver ? { name: d.trip.driver.full_name ?? "Người có xe", phone: d.trip.driver.phone } : null;
}
/** Chuyến thuê trên app còn chạy: bấm xong, huỷ ở trang chuyến xe. */
export const onTrip = (d: Pick<Delivery, "trip">) => !!d.trip && (d.trip.status === "open" || d.trip.status === "booked");

/** Đơn này ai lo xe: theo lời đã chốt, chưa ghi thì theo hồ sơ nơi mua. */
export const dealTruck = (d: Pick<Deal, "truck" | "buyer">) => d.truck ?? (buyerHasTruck(d.buyer) ? "buyer" : "farmer");
/** Đơn nơi mua phải tự lo đi lấy mà chưa xếp ai. */
export const needsDriver = (d: Deal) => d.status === "accepted" && !d.weigh_state && !d.delivery_id && dealTruck(d) === "buyer";

export const stopsKg = (s: Stop[]) => s.reduce((t, x) => t + Number(x.kg), 0);

export async function loadStops(supabase: SupabaseClient, ids: string[]) {
  const all = await Promise.all(ids.map((id) => supabase.rpc("delivery_stops", { p_delivery: id }).then((r) => (r.data ?? []) as Stop[])));
  return new Map(ids.map((id, i) => [id, all[i]]));
}

/** Lời nhắn gửi người chở qua Zalo: lấy ở đâu, gọi ai, giao về đâu. Không ghi giá mua. */
export function deliveryText(d: Delivery, stops: Stop[], when: string) {
  return [
    `Đi lấy hàng cho ${d.buyer?.full_name ?? "thương lái"}, ${when}`,
    ...stops.map((s, i) => `${i + 1}. ${s.label} ${formatQty(s.kg)}, ${[s.name, s.phone, s.place].filter(Boolean).join(", ")}`),
    d.to_place ? `Chở về: ${d.to_place}` : null,
  ]
    .filter(Boolean)
    .join("\n");
}

export const DELIVERY_ERRORS: Record<string, string> = {
  banned: "Tài khoản đang bị khoá.",
  bad: "Có chỗ chưa đúng. Bạn coi lại ngày đi lấy nhé.",
  bad_driver: "Bạn ghi tên người chở nhé. Số điện thoại có 10 số, bắt đầu bằng 0.",
  limit: "Hôm nay bạn xếp nhiều chuyến quá. Mai xếp tiếp nhé.",
  moved: "Đơn hoặc chuyến này vừa đổi. Bạn mở lại trang Hàng về nhé.",
  by_trip: "Chuyến này thuê xe trên app. Bạn sửa hoặc huỷ ở trang chuyến xe nhé.",
};
