import type { createClient } from "@/lib/supabase/server";

/** Lời khen cho bài khoe mùa. Khoá lưu trong post_likes.icon (migration 0033). */
export const REACTIONS = [
  { key: "hay", icon: "👍", label: "Hay" },
  { key: "mat_tay", icon: "🌱", label: "Mát tay" },
  { key: "trung_mua", icon: "🌾", label: "Trúng mùa" },
  { key: "sieng", icon: "🐃", label: "Siêng năng" },
  { key: "thuong", icon: "❤️", label: "Thương" },
] as const;
export type ReactionKey = (typeof REACTIONS)[number]["key"];
export type ReactionCounts = Partial<Record<ReactionKey, number>>;

export const isReaction = (v: unknown): v is ReactionKey => REACTIONS.some((r) => r.key === v);

/** Lời khen của mình và số người khen từng kiểu cho các bài đang hiện. */
export async function loadReactions(supabase: Awaited<ReturnType<typeof createClient>>, userId: string, postIds: string[]) {
  const mine = new Map<string, ReactionKey>();
  const counts = new Map<string, ReactionCounts>();
  if (postIds.length === 0) return { mine, counts };
  const [own, all] = await Promise.all([
    supabase.from("post_likes").select("post_id, icon").eq("user_id", userId).in("post_id", postIds),
    supabase.rpc("post_reaction_counts", { p_ids: postIds }),
  ]);
  for (const r of (own.data ?? []) as { post_id: string; icon: ReactionKey }[]) mine.set(r.post_id, r.icon);
  for (const r of (all.data ?? []) as { post_id: string; icon: ReactionKey; n: number }[]) counts.set(r.post_id, { ...counts.get(r.post_id), [r.icon]: r.n });
  return { mine, counts };
}
