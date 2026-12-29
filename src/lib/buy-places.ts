import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { formatDistance, rankByProximity, type Place } from "./geo";
import { REQUEST_COLUMNS, type BuyRequest } from "./market";
import { placeName } from "./retail";

const COLS = "id, full_name, phone, bio, commune, district, lat, lng, rating_avg, rating_count, vehicles, haul_on, buy_truck, pay_terms, license_no, buy_kind, buy_market, receive_place, receive_hours";
type Row = Place & {
  id: string;
  full_name: string | null;
  phone: string | null;
  bio: string | null;
  rating_avg: number | null;
  rating_count: number | null;
  vehicles: string[];
  haul_on: boolean;
  buy_truck: boolean | null;
  pay_terms: string[];
  license_no: string | null;
  buy_kind: string;
  buy_market: string | null;
  receive_place: string | null;
  receive_hours: string | null;
};
export type TradeStats = { deals: number; people: number };
export type BuyPlace = Row & { name: string; km: number | null; distance: string | null; items: BuyRequest[]; stats: TradeStats };

export async function tradeStats(supabase: SupabaseClient, ids: string[]) {
  const { data } = await supabase.rpc("trade_stats", { p_ids: ids });
  const all = (data ?? {}) as Record<string, TradeStats>;
  return (id: string) => all[id] ?? { deals: 0, people: 0 };
}

/** Các nơi thu mua đã ghi rõ mình là chợ, siêu thị, bách hoá hay vựa lớn, gần trước, kèm bảng giá đang mua. `km` null: mọi nơi. */
export async function loadBuyPlaces(supabase: SupabaseClient, viewer: Place, o: { km?: number | null; ids?: string[] } = {}): Promise<BuyPlace[]> {
  let q = supabase.from("profiles").select(COLS).eq("role", "buyer").eq("is_banned", false).not("buy_kind", "is", null).not("full_name", "is", null).limit(300);
  if (o.ids) q = q.in("id", o.ids);
  const { data } = await q;
  const near = rankByProximity(viewer, (data ?? []) as unknown as Row[]).filter((r) => o.km == null || (r.km != null ? r.km <= o.km : r.tier <= 2));
  if (!near.length) return [];
  const ids = near.map((r) => r.item.id);
  const [{ data: reqs }, stats] = await Promise.all([
    supabase.from("buy_requests").select(REQUEST_COLUMNS).in("buyer_id", ids).eq("status", "open").order("crop_label").limit(1000),
    tradeStats(supabase, ids),
  ]);
  const items = (reqs ?? []) as unknown as BuyRequest[];
  return near.map(({ item: p, km, sameCommune }) => ({
    ...p,
    name: placeName(p),
    km,
    distance: formatDistance(km, sameCommune),
    items: items.filter((r) => r.buyer_id === p.id),
    stats: stats(p.id),
  }));
}
