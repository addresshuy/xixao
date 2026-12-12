import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { findCrop } from "./crops";
import { todayVN } from "./constants";
import { planOf, PLOT_COLUMNS, type Plot } from "./plots";

/**
 * Nhắc việc mùa vụ: mỗi chủ ruộng nhận 1 thông báo / ngày gom các việc hôm nay và ngày mai
 * (bón phân, phun thuốc, thu hoạch...). Không gửi trùng nhờ cột dedupe.
 */
export async function queueTaskReminders(admin: SupabaseClient) {
  const today = todayVN();
  const tomorrow = todayVN(1);
  const { data } = await admin
    .from("plots")
    .select(`${PLOT_COLUMNS}, owner_id, owner:profiles!plots_owner_id_fkey(is_banned)`)
    .eq("status", "growing")
    .limit(5000);
  const plots = (data ?? []) as unknown as (Plot & { owner_id: string; owner: { is_banned: boolean } | null })[];

  const byOwner = new Map<string, { plot: Plot; title: string; date: string }[]>();
  for (const p of plots) {
    if (p.owner?.is_banned) continue;
    for (const t of planOf(p)) {
      if (t.done || (t.date !== today && t.date !== tomorrow)) continue;
      const list = byOwner.get(p.owner_id) ?? [];
      list.push({ plot: p, title: t.title, date: t.date });
      byOwner.set(p.owner_id, list);
    }
  }

  const rows = [...byOwner].map(([owner, list]) => {
    const first = list[0];
    const when = (d: string) => (d === today ? "Hôm nay" : "Ngày mai");
    const lines = list.slice(0, 2).map((x) => `${when(x.date)}: ${x.title} (${findCrop(x.plot.crop)?.icon ?? ""} ${x.plot.name})`);
    return {
      user_id: owner,
      kind: "task_reminder",
      title: list.length > 1 ? `📋 ${list.length} việc ruộng cần làm` : `📋 ${when(first.date)}: ${first.title}`,
      body: (list.length > 1 ? lines.join(" · ") : `${findCrop(first.plot.crop)?.icon ?? ""} ${first.plot.name}`) + " · Chạm để xem hoặc thuê người",
      url: list.length > 1 ? "/trang-chu" : `/ruong-cua-toi/${first.plot.id}`,
      dedupe: `tasks:${today}`,
    };
  });
  if (!rows.length) return 0;
  const { data: inserted, error } = await admin
    .from("notifications")
    .upsert(rows, { onConflict: "user_id,dedupe", ignoreDuplicates: true })
    .select("id");
  if (error) throw new Error(error.message);
  return inserted?.length ?? 0;
}
