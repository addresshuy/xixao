import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

/** Lịch chở của người có xe: chuyến trên app đã gọi / đã chốt, cộng chuyến nhận ngoài app tự ghi. */
export type TripEntry = {
  key: string;
  kind: "app" | "own";
  id: string;
  date: string;
  time: string | null;
  goods: string;
  kg: number | null;
  who: string | null;
  toId: string | null;
  phone: string | null;
  from: string | null;
  to: string | null;
  lat: number | null;
  lng: number | null;
  amount: number | null;
  /** booked: đã chốt; wait: đã ghi giá, chờ chủ hàng; open: đã gọi, chưa chốt; done: giao xong. */
  state: "booked" | "wait" | "open" | "done";
  fuel: number;
  helper: number;
  paid: boolean;
};

const TRIP = "id, owner_id, goods, quantity_kg, from_place, to_place, trip_date, trip_time, lat, lng, status, agreed_price, price_offer, owner:profiles!haul_trips_owner_id_fkey(full_name, phone)";
type TripRow = {
  id: string;
  owner_id: string;
  goods: string;
  quantity_kg: number | null;
  from_place: string;
  to_place: string;
  trip_date: string;
  trip_time: string | null;
  lat: number | null;
  lng: number | null;
  status: string;
  agreed_price: number | null;
  price_offer: number | null;
  owner: { full_name: string | null; phone: string | null } | null;
  book?: { fuel: number; helper: number; paid_at: string | null }[];
};
const num = (n: number | null) => (n == null ? null : Number(n));

export async function loadTrips(supabase: SupabaseClient, userId: string, from: string, to: string): Promise<TripEntry[]> {
  const [taken, bids, own] = await Promise.all([
    supabase.from("haul_trips").select(`${TRIP}, book:haul_books(fuel, helper, paid_at)`).eq("driver_id", userId).in("status", ["booked", "done"]).gte("trip_date", from).lte("trip_date", to).limit(500),
    supabase.from("haul_bids").select(`price, claimed_at, trip_date, trip_time, trip:haul_trips!inner(${TRIP})`).eq("driver_id", userId).eq("status", "pending").eq("trip.status", "open").limit(200),
    supabase.from("own_trips").select("id, trip_date, trip_time, goods, who, phone, from_place, to_place, amount, fuel, helper, done_at, paid_at").eq("owner_id", userId).gte("trip_date", from).lte("trip_date", to).limit(500),
  ]);
  const base = (t: TripRow) => ({ key: `a${t.id}`, kind: "app" as const, id: t.id, goods: t.goods, kg: num(t.quantity_kg), who: t.owner?.full_name ?? null, toId: t.owner_id, phone: t.owner?.phone ?? null, from: t.from_place, to: t.to_place, lat: t.lat, lng: t.lng });
  const out: TripEntry[] = [];
  for (const t of (taken.data ?? []) as unknown as TripRow[]) {
    const b = t.book?.[0];
    out.push({ ...base(t), date: t.trip_date, time: t.trip_time, amount: num(t.agreed_price), state: t.status === "done" ? "done" : "booked", fuel: Number(b?.fuel ?? 0), helper: Number(b?.helper ?? 0), paid: !!b?.paid_at });
  }
  type Bid = { price: number | null; claimed_at: string | null; trip_date: string | null; trip_time: string | null; trip: TripRow };
  for (const b of (bids.data ?? []) as unknown as Bid[]) {
    const date = b.trip_date ?? b.trip.trip_date;
    if (date < from || date > to) continue;
    out.push({ ...base(b.trip), date, time: b.trip_time ?? b.trip.trip_time, amount: num(b.claimed_at ? b.price : (b.price ?? b.trip.price_offer)), state: b.claimed_at ? "wait" : "open", fuel: 0, helper: 0, paid: false });
  }
  type Own = { id: string; trip_date: string; trip_time: string | null; goods: string; who: string | null; phone: string | null; from_place: string | null; to_place: string | null; amount: number | null; fuel: number; helper: number; done_at: string | null; paid_at: string | null };
  for (const o of (own.data ?? []) as Own[])
    out.push({ key: `o${o.id}`, kind: "own", id: o.id, date: o.trip_date, time: o.trip_time, goods: o.goods, kg: null, who: o.who, toId: null, phone: o.phone, from: o.from_place, to: o.to_place, lat: null, lng: null, amount: num(o.amount), state: o.done_at ? "done" : "booked", fuel: Number(o.fuel), helper: Number(o.helper), paid: !!o.paid_at });
  return out.sort((a, b) => a.date.localeCompare(b.date) || (a.time ?? "").localeCompare(b.time ?? ""));
}

/** Lời của chuyến: tiền chở trừ xăng dầu, người phụ. */
export const tripProfit = (e: Pick<TripEntry, "amount" | "fuel" | "helper">) => (e.amount ?? 0) - e.fuel - e.helper;
export const doneHref = (e: Pick<TripEntry, "kind" | "id">) => `/lich-cho/xong?${e.kind === "app" ? "chuyen" : "rieng"}=${e.id}`;
