import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { DEAL_COLUMNS, type Deal } from "@/lib/deal";
import { DELIVERY_COLUMNS, dealTruck, needsDriver, type Delivery } from "@/lib/deliveries";

export async function loadDelivery(supabase: SupabaseClient, id: string) {
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  const { data } = await supabase.from("deliveries").select(DELIVERY_COLUMNS).eq("id", id).maybeSingle();
  return data as unknown as Delivery | null;
}

/** Chuyến mình được giao đi lấy, chưa xong. */
export async function loadMyHauls(supabase: SupabaseClient, userId: string) {
  const { data } = await supabase.from("deliveries").select(DELIVERY_COLUMNS).eq("driver_id", userId).in("state", ["cho", "dang"]).order("ship_date").limit(20);
  return (data ?? []) as unknown as Delivery[];
}

const byDate = (a: Deal, b: Deal) => a.pickup_date.localeCompare(b.pickup_date);

/** Hàng đang về của nơi mua: đơn chưa có người chở, chuyến đang chạy, chủ ruộng chở tới, hàng tới rồi chờ cân. */
export async function loadIncoming(supabase: SupabaseClient, userId: string) {
  const [{ data: rows }, { data: trips }] = await Promise.all([
    supabase.from("produce_offers").select(DEAL_COLUMNS).eq("buyer_id", userId).eq("status", "accepted").order("pickup_date").limit(200),
    supabase.from("deliveries").select(DELIVERY_COLUMNS).eq("buyer_id", userId).in("state", ["cho", "dang"]).order("ship_date").order("created_at").limit(100),
  ]);
  const deals = (rows ?? []) as unknown as Deal[];
  const running = (trips ?? []) as unknown as Delivery[];
  const live = new Set(running.map((d) => d.id));
  // Cân tại ruộng xong thì đơn đã xong, nhưng hàng vẫn còn trên đường về
  const { data: weighed } = running.length
    ? await supabase.from("produce_offers").select(DEAL_COLUMNS).eq("buyer_id", userId).eq("status", "done").in("delivery_id", [...live])
    : { data: [] };
  const carried = [...deals, ...((weighed ?? []) as unknown as Deal[])];
  return {
    deals,
    trips: running.map((d) => ({ d, deals: carried.filter((x) => x.delivery_id === d.id) })),
    todo: deals.filter(needsDriver).sort(byDate),
    byFarmer: deals.filter((d) => !d.weigh_state && !d.delivery_id && dealTruck(d) === "farmer").sort(byDate),
    arrived: deals.filter((d) => d.delivery_id && !live.has(d.delivery_id) && (!d.weigh_state || d.weigh_state === "dang")).sort(byDate),
  };
}
export type Incoming = Awaited<ReturnType<typeof loadIncoming>>;
