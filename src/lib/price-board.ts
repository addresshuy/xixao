import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { PRICE_DAYS, PRICE_KM, type BoardRow } from "./prices";

type Where = { lat: number | null; lng: number | null; district: string | null };

/** Bảng giá quanh người xem (all = cả nước). */
export async function loadBoard(supabase: SupabaseClient, at: Where | null, all = false) {
  const { data } = await supabase.rpc("price_board", {
    p_lat: all ? null : at?.lat ?? null,
    p_lng: all ? null : at?.lng ?? null,
    p_km: all ? null : PRICE_KM,
    p_district: all ? null : at?.district ?? null,
    p_days: PRICE_DAYS,
  });
  return (data ?? []) as BoardRow[];
}
