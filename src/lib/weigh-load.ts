import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

export type WeighRow = { id: string; pos: number; kg: number; bags: number; gross_kg: number | null; tare_kg: number | null; removed: boolean };
export type WeighLog = { id: string; weigh_id: string; label: number | null; action: "sua" | "bo" | "them"; old_kg: number | null; new_kg: number | null; at: string; by: { full_name: string | null } | null };

/** Mọi lần cân của đơn theo thứ tự, và các lần đã sửa. Lấy từng 1.000 dòng vì xe lúa lớn có thể cả ngàn bao. */
export async function loadWeighs(supabase: SupabaseClient, offerId: string) {
  const list: WeighRow[] = [];
  for (let from = 0; from < 5000; from += 1000) {
    const { data } = await supabase
      .from("deal_weighs")
      .select("id, pos, kg, bags, gross_kg, tare_kg, removed")
      .eq("offer_id", offerId)
      .order("pos")
      .order("id")
      .range(from, from + 999);
    list.push(...((data ?? []) as WeighRow[]));
    if ((data?.length ?? 0) < 1000) break;
  }
  const { data: log } = await supabase
    .from("deal_weigh_log")
    .select("id, weigh_id, label, action, old_kg, new_kg, at, by:profiles!deal_weigh_log_by_id_fkey(full_name)")
    .eq("offer_id", offerId)
    .order("at")
    .limit(1000);
  return { list, log: (log ?? []) as unknown as WeighLog[] };
}
