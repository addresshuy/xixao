import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { PRICE_DAYS, PRICE_KM, priceCrop, type BoardRow, type PriceCrop } from "./prices";

type Where = { lat: number | null; lng: number | null; district: string | null };

/** Bảng giá quanh người xem (all = cả nước). */
export async function loadBoard(supabase: SupabaseClient, at: Where | null, all = false, days = PRICE_DAYS) {
  const { data } = await supabase.rpc("price_board", {
    p_lat: all ? null : at?.lat ?? null,
    p_lng: all ? null : at?.lng ?? null,
    p_km: all ? null : PRICE_KM,
    p_district: all ? null : at?.district ?? null,
    p_days: days,
  });
  return (data ?? []) as BoardRow[];
}

/** Loại bà con tự thêm ("x:...") có người báo giá trong 60 ngày qua, cả nước, để chọn lại thay vì thêm trùng. */
export async function loadCustomCrops(supabase: SupabaseClient) {
  const rows = await loadBoard(supabase, null, true, 60);
  return rows.map((r) => priceCrop(r.crop)).filter((c): c is PriceCrop => !!c?.custom);
}
