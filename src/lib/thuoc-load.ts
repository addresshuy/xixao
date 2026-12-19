import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { InputPrice } from "./thuoc";

type Where = { lat: number | null; lng: number | null; district: string | null };

/** Bán kính lấy giá thuốc, phân quanh người xem (km). */
export const INPUT_KM = 15;

/** Giá thuốc, phân bà con báo quanh người xem trong 30 ngày qua. */
export async function loadInputPrices(supabase: SupabaseClient, at: Where | null) {
  const { data } = await supabase.rpc("input_prices", { p_lat: at?.lat ?? null, p_lng: at?.lng ?? null, p_km: INPUT_KM, p_district: at?.district ?? null });
  return (data ?? []) as InputPrice[];
}

export type ShopPrice = { shop: string; price: number; last_at: string; reporters: number; commune: string | null };

/** Đại lý bà con đã mua 1 món, rẻ trước. */
export async function loadShops(supabase: SupabaseClient, item: string, at: Where | null) {
  const { data } = await supabase.rpc("input_shops", { p_item: item, p_lat: at?.lat ?? null, p_lng: at?.lng ?? null, p_km: INPUT_KM, p_district: at?.district ?? null });
  return (data ?? []) as ShopPrice[];
}
