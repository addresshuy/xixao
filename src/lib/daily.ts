import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { cropOf, daysBetween } from "./crops";
import { todayVN } from "./constants";
import { loadReports, outbreaksFor, pestsStarting } from "./outbreaks";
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
    .select(`${PLOT_COLUMNS}, owner_id, owner:profiles!plots_owner_id_fkey(is_banned, district, commune, lat, lng)`)
    .eq("status", "growing")
    .limit(5000);
  const plots = (data ?? []) as unknown as (Plot & {
    owner_id: string;
    owner: { is_banned: boolean; district: string | null; commune: string | null; lat: number | null; lng: number | null } | null;
  })[];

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
    const lines = list.slice(0, 2).map((x) => `${when(x.date)}: ${x.title} (${cropOf(x.plot).icon} ${x.plot.name})`);
    return {
      user_id: owner,
      kind: "task_reminder",
      title: list.length > 1 ? `📋 ${list.length} việc ruộng cần làm` : `📋 ${when(first.date)}: ${first.title}`,
      body: (list.length > 1 ? lines.join(" · ") : `${cropOf(first.plot).icon} ${first.plot.name}`) + " · Chạm để xem hoặc thuê người",
      url: list.length > 1 ? "/trang-chu" : `/ruong-cua-toi/${first.plot.id}`,
      dedupe: `tasks:${today}`,
    };
  });
  rows.push(...(await pestAlerts(admin, plots, today)));
  if (!rows.length) return 0;
  const { data: inserted, error } = await admin
    .from("notifications")
    .upsert(rows, { onConflict: "user_id,dedupe", ignoreDuplicates: true })
    .select("id");
  if (error) throw new Error(error.message);
  return inserted?.length ?? 0;
}

/**
 * Cảnh báo sâu bệnh, mỗi chủ ruộng tối đa 1 thông báo / ngày:
 * bà con gần thửa (15 km) mới báo bị bệnh của loại cây đó trên Bảng tin xóm (ưu tiên),
 * hoặc thửa vừa tới giai đoạn hay bị một bệnh. Báo gần đó chỉ nhắc lại sau 7 ngày cho cùng bệnh.
 */
async function pestAlerts(
  admin: SupabaseClient,
  plots: (Plot & { owner_id: string; owner: { is_banned: boolean; district: string | null; commune: string | null; lat: number | null; lng: number | null } | null })[],
  today: string,
) {
  const live = plots.filter((p) => !p.owner?.is_banned && p.crop !== "khac");
  if (!live.length) return [];
  const reports = await loadReports(admin, [...new Set(live.map((p) => p.crop))]);
  const week = Math.floor(daysBetween("2026-01-05", today) / 7); // tuần, để không nhắc cùng bệnh gần đó quá 1 lần / tuần

  // Bệnh gần đó đã nhắc tuần này (dedupe riêng từng bệnh)
  const dayStart = new Date(`${today}T00:00:00+07:00`);
  const { data: sent } = await admin
    .from("notifications")
    .select("user_id, dedupe, created_at")
    .eq("kind", "pest_alert")
    .or(`dedupe.like.pestwk:${week}:%,created_at.gte.${dayStart.toISOString()}`);
  const already = new Set((sent ?? []).map((n) => `${n.user_id}|${n.dedupe}`));

  const out: { user_id: string; kind: string; title: string; body: string; url: string; dedupe: string }[] = [];
  // Ai đã nhận cảnh báo hôm nay (giờ VN) thì thôi, kể cả khi cron chạy lại
  const done = new Set((sent ?? []).filter((n) => new Date(n.created_at) >= dayStart).map((n) => n.user_id));
  for (const p of live) {
    if (done.has(p.owner_id)) continue;
    const at = { lat: p.lat ?? p.owner?.lat ?? null, lng: p.lng ?? p.owner?.lng ?? null, district: p.owner?.district ?? null, commune: p.owner?.commune ?? null };
    const near = outbreaksFor(p.crop, at, reports, p.owner_id).find((o) => !already.has(`${p.owner_id}|pestwk:${week}:${p.crop}:${o.pest.key}`));
    const crop = cropOf(p);
    if (near) {
      done.add(p.owner_id);
      out.push({
        user_id: p.owner_id,
        kind: "pest_alert",
        title: `🚨 Gần bạn có ${near.count} bà con báo bị ${near.pest.name}`,
        body: `${crop.icon} ${p.name}: thăm đồng xem có dấu hiệu không · Chạm để xem cách phòng`,
        url: `/ruong-cua-toi/${p.id}?mo=sau`,
        dedupe: `pestwk:${week}:${p.crop}:${near.pest.key}`,
      });
      continue;
    }
    const day = daysBetween(p.start_date, today);
    const starting = pestsStarting(p.crop, day)[0];
    if (starting) {
      done.add(p.owner_id);
      out.push({
        user_id: p.owner_id,
        kind: "pest_alert",
        title: `🐛 Sắp tới giai đoạn hay bị ${starting.name}`,
        body: `${crop.icon} ${p.name} (ngày thứ ${day}) · ${starting.when} · Chạm để xem cách phòng`,
        url: `/ruong-cua-toi/${p.id}?mo=sau`,
        dedupe: `pest:${today}`,
      });
    }
  }
  return out;
}
