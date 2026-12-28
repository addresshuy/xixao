import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { DEAL_COLUMNS, type Deal } from "./deal";

const ID = /^[0-9a-f-]{36}$/;

export async function loadDeal(supabase: SupabaseClient, id: string, userId: string): Promise<Deal | null> {
  if (!ID.test(id)) return null;
  const { data } = await supabase.from("produce_offers").select(DEAL_COLUMNS).eq("id", id).maybeSingle();
  const d = data as unknown as Deal | null;
  if (!d || (d.buyer_id !== userId && d.farmer_id !== userId)) return null;
  d.payments.sort((a, b) => a.paid_on.localeCompare(b.paid_on) || a.created_at.localeCompare(b.created_at));
  return d;
}

/** Đơn của mình, mới động tới lên trước. */
export async function loadDeals(supabase: SupabaseClient, userId: string): Promise<Deal[]> {
  const { data } = await supabase
    .from("produce_offers")
    .select(DEAL_COLUMNS)
    .or(`buyer_id.eq.${userId},farmer_id.eq.${userId}`)
    .in("status", ["pending", "accepted", "done"])
    .order("updated_at", { ascending: false })
    .limit(300);
  return (data ?? []) as unknown as Deal[];
}

export type CallRow = {
  id: number;
  from_id: string;
  to_id: string;
  channel: "call" | "zalo";
  created_at: string;
  outcome: "chot" | "chua" | "khong" | "bo" | null;
  job_id: string | null;
  listing_id: string | null;
  request_id: string | null;
  trip_id: string | null;
  product_id: string | null;
  from: { full_name: string | null; phone: string | null; role: string | null } | null;
  to: { full_name: string | null; phone: string | null; role: string | null } | null;
  listing: { crop: string; crop_label: string; variety: string | null; quantity_kg: number; price_per_kg: number | null } | null;
  request: { crop: string; crop_label: string; variety: string | null; quantity_kg: number } | null;
  trip: { goods: string; quantity_kg: number | null; trip_date: string; status: string } | null;
  job: { job_type: string } | null;
  product: { name: string } | null;
};
export const CALL_COLUMNS = `id, from_id, to_id, channel, created_at, outcome, job_id, listing_id, request_id, trip_id, product_id,
 from:profiles!contacts_from_id_fkey(full_name, phone, role), to:profiles!contacts_to_id_fkey(full_name, phone, role),
 listing:produce_listings(crop, crop_label, variety, quantity_kg, price_per_kg), request:buy_requests(crop, crop_label, variety, quantity_kg),
 trip:haul_trips(goods, quantity_kg, trip_date, status), job:jobs(job_type), product:supply_products(name)`;

/** Đã gọi mà chưa trả lời "Chốt giá được chưa?" / "Nhận chở chưa?", trong 14 ngày. Mỗi tin chỉ hỏi lượt gọi mới nhất. */
export async function loadUnanswered(supabase: SupabaseClient, userId: string, limit = 20): Promise<CallRow[]> {
  const { data } = await supabase
    .from("contacts")
    .select(CALL_COLUMNS)
    .eq("from_id", userId)
    .is("outcome", null)
    .or("listing_id.not.is.null,request_id.not.is.null,trip_id.not.is.null")
    .gte("created_at", new Date(Date.now() - 14 * 86_400_000).toISOString())
    .order("created_at", { ascending: false })
    .limit(limit);
  return (data ?? []) as unknown as CallRow[];
}

/** Có mấy việc đang chờ mình trong phần mua bán, chở hàng: để hiện số trên menu dưới. */
export async function countTodo(supabase: SupabaseClient, userId: string) {
  const [offers, calls, pays] = await Promise.all([
    supabase
      .from("produce_offers")
      .select("id", { count: "exact", head: true })
      .or(`and(confirm_by.eq.${userId},status.eq.accepted),weigh_confirm_by.eq.${userId},and(to_id.eq.${userId},status.eq.pending)`),
    supabase
      .from("contacts")
      .select("id", { count: "exact", head: true })
      .eq("from_id", userId)
      .is("outcome", null)
      .or("listing_id.not.is.null,request_id.not.is.null,trip_id.not.is.null")
      .gte("created_at", new Date(Date.now() - 14 * 86_400_000).toISOString()),
    supabase
      .from("deal_payments")
      .select("id, produce_offers!inner(farmer_id)", { count: "exact", head: true })
      .eq("produce_offers.farmer_id", userId)
      .is("confirmed_at", null)
      .is("rejected_at", null),
  ]);
  return { offers: offers.count ?? 0, calls: calls.count ?? 0, pays: pays.count ?? 0 };
}
