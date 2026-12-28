import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { todayVN } from "@/lib/constants";
import { rankByProximity, type Place } from "@/lib/geo";
import { LISTING_COLUMNS, REQUEST_COLUMNS, type BuyRequest, type Listing } from "@/lib/market";
import type { BoardRow } from "@/lib/prices";

export type ListingRow = Listing & {
  owner: { full_name: string | null; rating_avg: number | null; rating_count: number | null; expert: boolean; phone: string | null } | null;
};
export type RequestRow = BuyRequest & { buyer: { buy_kind: string | null; district: string | null; full_name: string | null; rating_avg: number | null; rating_count: number | null } | null };

/** Trong bán kính: có km thì so km; thiếu vị trí thì cùng xã / cùng huyện. km = null là mọi nơi. */
export function within<T extends Place>(viewer: Place, items: T[], km: number | null) {
  return rankByProximity(viewer, items).filter((r) => km == null || (r.km != null ? r.km <= km : r.tier <= 2));
}

/** Tin bán đang mở (không phải của mình), lọc theo loại nếu có. */
export async function openListings(supabase: SupabaseClient, userId: string, f?: { crop: string; label: string | null }) {
  let q = supabase
    .from("produce_listings")
    .select(`${LISTING_COLUMNS}, owner:profiles!produce_listings_owner_id_fkey(full_name, rating_avg, rating_count, expert, phone)`)
    .eq("status", "open")
    .neq("owner_id", userId)
    .gte("ready_from", todayVN(-60))
    .order("created_at", { ascending: false })
    .limit(f ? 200 : 500);
  if (f) q = q.eq("crop", f.crop);
  const { data, error } = await q;
  return { rows: (data ?? []) as unknown as ListingRow[], error };
}

/** Tin cần mua đang mở (không phải của mình). */
export async function openRequests(supabase: SupabaseClient, userId: string, f?: { crop: string; label: string | null }) {
  let q = supabase
    .from("buy_requests")
    .select(`${REQUEST_COLUMNS}, buyer:profiles!buy_requests_buyer_id_fkey(buy_kind, district, full_name, rating_avg, rating_count)`)
    .eq("status", "open")
    .neq("buyer_id", userId)
    .order("created_at", { ascending: false })
    .limit(f ? 200 : 500);
  if (f) q = q.eq("crop", f.crop);
  const { data, error } = await q;
  return { rows: (data ?? []) as unknown as RequestRow[], error };
}

/** Bảng giá 7 ngày trong bán kính (null = cả nước). */
export async function boardNear(supabase: SupabaseClient, at: Place, km: number | null) {
  const { data } = await supabase.rpc("price_board", {
    p_lat: km == null ? null : at.lat,
    p_lng: km == null ? null : at.lng,
    p_km: km,
    p_district: km == null ? null : at.district,
    p_days: 7,
  });
  return (data ?? []) as BoardRow[];
}
