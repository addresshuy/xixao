/** Sổ bán hàng và giao hàng của đại lý. Chỉ đại lý thấy. */
import { localPhone } from "./constants";

export const SHIP_WAYS = [
  { value: "lay", icon: "🏪", label: "Khách tự lấy" },
  { value: "tu_cho", icon: "🚚", label: "Cửa hàng chở" },
  { value: "thue", icon: "🤝", label: "Tìm người chở" },
] as const;
export type ShipWay = (typeof SHIP_WAYS)[number]["value"];

export type SaleItemRow = { id: number; product_id: string | null; name: string; pack: string | null; qty: number; price: number; amount: number };
export type Sale = {
  id: string;
  buyer_name: string | null;
  buyer_phone: string | null;
  sold_on: string;
  goods: number;
  paid: number;
  total: number;
  owed: number;
  note: string | null;
  ship: ShipWay;
  ship_state: "cho" | "dang" | "xong";
  ship_to: string | null;
  ship_on: string | null;
  ship_fee: number | null;
  ship_payer: "khach" | "shop";
  carrier_name: string | null;
  carrier_phone: string | null;
  cancelled_at: string | null;
  items: SaleItemRow[];
  trip: { id: string; status: string; agreed_price: number | null; driver: { full_name: string | null; phone: string | null } | null } | null;
};
export const SALE_COLUMNS =
  "id, buyer_name, buyer_phone, sold_on, goods, paid, total, owed, note, ship, ship_state, ship_to, ship_on, ship_fee, ship_payer, carrier_name, carrier_phone, cancelled_at, items:shop_sale_items(id, product_id, name, pack, qty, price, amount), trip:haul_trips(id, status, agreed_price, driver:profiles!haul_trips_driver_id_fkey(full_name, phone))";

export const SHIP_STATES = {
  cho: { label: "Chưa giao", cls: "bg-amber-100 text-amber-900" },
  dang: { label: "Đang chở", cls: "bg-blue-100 text-blue-900" },
  xong: { label: "Đã giao", cls: "bg-green-100 text-green-900" },
} as const;

/** Người chở: xe nhận chuyến trên app, hoặc người quen đại lý tự ghi. */
export function carrierOf(s: Sale) {
  const live = s.trip && s.trip.status !== "cancelled" && s.trip.status !== "hidden" ? s.trip : null;
  if (live?.driver) return { name: live.driver.full_name ?? "Người chở", phone: live.driver.phone, trip: live };
  if (s.carrier_name || s.carrier_phone) return { name: s.carrier_name ?? "Người chở", phone: s.carrier_phone, trip: null };
  return live ? { name: null, phone: null, trip: live } : null;
}

/** Khách quen để chọn nhanh khi ghi bán. */
export type Customer = { name: string; phone: string | null };
export function uniqueCustomers(rows: { name: string | null; phone: string | null }[]): Customer[] {
  const out = new Map<string, Customer>();
  for (const r of rows) {
    const name = r.name?.trim();
    if (!name) continue;
    const phone = r.phone ? localPhone(r.phone) : null;
    const k = phone ?? name.toLowerCase();
    if (!out.has(k)) out.set(k, { name, phone });
  }
  return [...out.values()];
}
