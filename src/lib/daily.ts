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
    .select(`${PLOT_COLUMNS}, owner_id, owner:profiles!plots_owner_id_fkey(full_name, is_banned, district, commune, lat, lng)`)
    .eq("status", "growing")
    .limit(5000);
  const plots = (data ?? []) as unknown as (Plot & {
    owner_id: string;
    owner: { full_name?: string | null; is_banned: boolean; district: string | null; commune: string | null; lat: number | null; lng: number | null } | null;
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
      url: list.length > 1 ? "/cua-toi" : `/ruong-cua-toi/${first.plot.id}`,
      dedupe: `tasks:${today}`,
    };
  });
  const pests = await pestAlerts(admin, plots, today);
  rows.push(...pests);
  rows.push(...(await familyReminders(admin, plots, pests, today)));
  rows.push(...(await communityReminders(admin, tomorrow)));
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
  plots: (Plot & { owner_id: string; owner: { full_name?: string | null; is_banned: boolean; district: string | null; commune: string | null; lat: number | null; lng: number | null } | null })[],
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

/**
 * Nhà mình: nhắc con cháu ở xa khi ruộng nhà sắp thu (trong 7 ngày) và khi gần nhà có dịch.
 * Mỗi thửa nhắc thu 1 lần cho mỗi ngày thu; cảnh báo dịch theo đúng cảnh báo của ba mẹ.
 */
async function familyReminders(
  admin: SupabaseClient,
  plots: (Plot & { owner_id: string; owner: { full_name?: string | null; is_banned: boolean } | null })[],
  pests: { user_id: string; title: string; body: string; dedupe: string; url: string }[],
  today: string,
) {
  const owners = [...new Set(plots.map((p) => p.owner_id))];
  if (!owners.length) return [];
  const { data } = await admin.from("family_links").select("parent_id, child_id").in("parent_id", owners).limit(10000);
  const kids = new Map<string, string[]>();
  for (const l of data ?? []) kids.set(l.parent_id, [...(kids.get(l.parent_id) ?? []), l.child_id]);
  const out: { user_id: string; kind: string; title: string; body: string; url: string; dedupe: string }[] = [];
  for (const p of plots) {
    const children = kids.get(p.owner_id);
    if (!children || p.owner?.is_banned) continue;
    const left = daysBetween(today, p.harvest_date);
    if (left < 0 || left > 7) continue;
    const crop = cropOf(p);
    const who = p.owner?.full_name ?? "ba mẹ";
    for (const c of children) {
      out.push({
        user_id: c,
        kind: "family",
        title: left === 0 ? `🧺 Ruộng nhà ${who}: hôm nay thu ${crop.label.toLowerCase()}` : `🧺 Ruộng nhà ${who}: còn ${left} ngày thu ${crop.label.toLowerCase()}`,
        body: "Gọi hỏi thăm, hay mở đợt bán hàng quê cho bạn bè · Chạm để xem",
        url: `/nha-minh/${p.owner_id}`,
        dedupe: `fam-harvest:${p.id}:${p.harvest_date}`,
      });
    }
  }
  for (const a of pests) {
    if (!a.dedupe.startsWith("pestwk:")) continue; // chỉ dịch thật quanh nhà, không nhắc giai đoạn
    const who = plots.find((p) => p.owner_id === a.user_id)?.owner?.full_name ?? "ba mẹ";
    for (const c of kids.get(a.user_id) ?? []) {
      out.push({ user_id: c, kind: "family", title: `${a.title.replace("Gần bạn", "Gần nhà")} (ruộng nhà ${who})`, body: "Gọi nhắc ba mẹ thăm đồng · Chạm để xem ruộng", url: `/nha-minh/${a.user_id}`, dedupe: `fam-${a.dedupe}:${a.user_id}` });
    }
  }
  return out;
}

/** Việc chung của xóm: nhắc người tham gia (và người rủ) trước 1 ngày. */
async function communityReminders(admin: SupabaseClient, tomorrow: string) {
  const { data } = await admin
    .from("community_tasks")
    .select("id, author_id, title, work_time, place, members:community_task_members(user_id, role)")
    .eq("status", "open")
    .eq("work_date", tomorrow)
    .limit(1000);
  const out: { user_id: string; kind: string; title: string; body: string; url: string; dedupe: string }[] = [];
  for (const t of (data ?? []) as { id: string; author_id: string; title: string; work_time: string | null; place: string | null; members: { user_id: string; role: string }[] }[]) {
    const who = new Set([t.author_id, ...t.members.filter((m) => m.role === "join").map((m) => m.user_id)]);
    for (const u of who) {
      out.push({
        user_id: u,
        kind: "community",
        title: `🤝 Mai: ${t.title}`,
        body: [t.work_time ? `${t.work_time.slice(0, 5)}` : null, t.place].filter(Boolean).join(" · ") || "Chạm để xem ai tham gia",
        url: `/viec-chung/${t.id}`,
        dedupe: `ct-remind:${t.id}`,
      });
    }
  }
  return out;
}
