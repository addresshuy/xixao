import type { SupabaseClient } from "@supabase/supabase-js";
import { dayMonth, skillLabel, todayVN, weekdayVN } from "@/lib/constants";
import { byTime, checkDay, formatTime, LEVEL_TITLE, NO_SLOT, shiftFromText, type Slot, type SlotItem, type SlotKind } from "@/lib/gio";
import { jobTitle } from "@/lib/job-note";
import { buyerHasTruck } from "@/lib/deal";
import { lunarShort } from "@/lib/lunar";
import { deliverPush } from "@/lib/push";
import { createAdminClient } from "@/lib/supabase/admin";

type TimeRow = { user_id: string; kind: SlotKind; ref: string; shift: Slot["shift"]; start_min: number | null; dur_min: number | null };
/** Giờ mỗi người tự ghi cho việc, chuyến của ngày mai. */
async function loadTimes(admin: SupabaseClient, refs: string[]) {
  const out = new Map<string, Slot>();
  for (let i = 0; i < refs.length; i += 200) {
    const { data, error } = await admin.from("work_times").select("user_id, kind, ref, shift, start_min, dur_min").in("ref", refs.slice(i, i + 200));
    if (error) throw error;
    for (const r of (data ?? []) as TimeRow[]) out.set(`${r.user_id}:${r.kind}:${r.ref}`, { shift: r.shift, start: r.start_min, dur: r.dur_min });
  }
  return out;
}
const slotItem = (ref: SlotItem["ref"], s: Slot): SlotItem => ({ ...s, ref, date: "", name: "", who: null, phone: null, lat: null, lng: null, sure: true, dayPaid: false });
/** Ngày mai có việc đụng giờ thì nói ngay trên đầu tin nhắc. */
const warnOf = (items: SlotItem[]) => {
  const level = checkDay(items)?.level;
  return level === "clash" || level === "tight" ? `${LEVEL_TITLE[level]}, mở lịch coi lại nhé. ` : "";
};

/** Nhắc người đã hẹn làm ngày mai: làm cho ai, việc gì, ở đâu. Mỗi người một thông báo, không gửi trùng. */
async function queueTomorrow(admin: SupabaseClient) {
  const day = todayVN(1);
  const [{ data: apps, error }, { data: own, error: ownError }] = await Promise.all([
    admin
      .from("applications")
      .select("worker_id, status, worker_booked_at, worker:profiles!applications_worker_id_fkey(is_banned), job:jobs!inner(id, job_type, note, commune, for_name, status, work_date, owner:profiles!jobs_owner_id_fkey(full_name))")
      .eq("job.work_date", day)
      .in("status", ["pending", "later", "chosen"])
      .limit(5000),
    admin.from("own_jobs").select("id, owner_id, title, who, place").eq("work_date", day).limit(5000),
  ]);
  if (error || ownError) throw error ?? ownError;
  type App = {
    worker_id: string;
    status: string;
    worker_booked_at: string | null;
    worker: { is_banned: boolean } | null;
    job: { id: string; job_type: string; note: string | null; commune: string; for_name: string | null; status: string; owner: { full_name: string | null } | null };
  };
  type Item = { title: string; who: string | null; place: string | null; at: SlotItem };
  const times = await loadTimes(admin, [...((apps ?? []) as unknown as App[]).map((a) => a.job.id), ...(own ?? []).map((o) => o.id as string)]);
  const at = (user: string, kind: SlotKind, id: string) => slotItem(`${kind}:${id}`, times.get(`${user}:${kind}:${id}`) ?? NO_SLOT);
  const by = new Map<string, Item[]>();
  const add = (id: string, x: Item) => by.set(id, [...(by.get(id) ?? []), x]);
  for (const a of (apps ?? []) as unknown as App[]) {
    if (a.worker?.is_banned || a.job.status === "hidden" || !(a.status === "chosen" || a.worker_booked_at)) continue;
    add(a.worker_id, { title: jobTitle(a.job, skillLabel(a.job.job_type)), who: a.job.for_name ?? a.job.owner?.full_name ?? null, place: a.job.commune, at: at(a.worker_id, "job", a.job.id) });
  }
  for (const o of own ?? []) add(o.owner_id, { title: o.title, who: o.who, place: o.place, at: at(o.owner_id, "own_job", o.id) });
  for (const l of by.values()) l.sort((a, b) => byTime(a.at, b.at));
  const rows = [...by].map(([user_id, list]) => ({
    user_id,
    kind: "work_tomorrow",
    title: (list.length > 1 ? `📅 Mai bạn có ${list.length} việc` : `📅 Mai bạn làm${list[0].who ? ` cho ${list[0].who}` : ""}`).slice(0, 120),
    body: `${warnOf(list.map((x) => x.at))}${list.map((x) => [x.at.start != null ? `${formatTime(x.at.start)}:` : null, x.title, list.length > 1 && x.who ? `cho ${x.who}` : null, x.place ? `ở ${x.place}` : null].filter(Boolean).join(" ")).join("; ")}. ${weekdayVN(day)} ${dayMonth(day)} (${lunarShort(day)}).`.slice(0, 200),
    url: `/lich-lam?ngay=${day}`,
    dedupe: `mai:${day}`,
  }));
  if (!rows.length) return 0;
  const { error: failed } = await admin.from("notifications").upsert(rows, { onConflict: "user_id,dedupe", ignoreDuplicates: true });
  if (failed) throw failed;
  return rows.length;
}

type Row = { user_id: string; kind: string; title: string; body: string; url: string; dedupe: string };
async function push(admin: SupabaseClient, rows: Row[]) {
  if (!rows.length) return 0;
  const { error } = await admin.from("notifications").upsert(rows.map((r) => ({ ...r, title: r.title.slice(0, 120), body: r.body.slice(0, 200) })), { onConflict: "user_id,dedupe", ignoreDuplicates: true });
  if (error) throw error;
  return rows.length;
}

/** Đã gọi hôm nay hay hôm qua mà chưa trả lời "Chốt giá được chưa?", "Nhận chở chưa?": nhắc một lần mỗi chiều. */
async function queueCalls(admin: SupabaseClient) {
  const { data, error } = await admin
    .from("contacts")
    .select("from_id, trip_id, to:profiles!contacts_to_id_fkey(full_name), from:profiles!contacts_from_id_fkey(is_banned)")
    .is("outcome", null)
    .or("listing_id.not.is.null,request_id.not.is.null,trip_id.not.is.null")
    .gte("created_at", new Date(Date.now() - 2 * 86_400_000).toISOString())
    .order("created_at", { ascending: false })
    .limit(5000);
  if (error) throw error;
  type C = { from_id: string; trip_id: string | null; to: { full_name: string | null } | null; from: { is_banned: boolean } | null };
  const by = new Map<string, C[]>();
  for (const c of (data ?? []) as unknown as C[]) if (!c.from?.is_banned) by.set(c.from_id, [...(by.get(c.from_id) ?? []), c]);
  return push(
    admin,
    [...by].map(([user_id, l]) => ({
      user_id,
      kind: "ask_call",
      title: l.every((c) => c.trip_id) ? "📞 Nhận chở chưa?" : "📞 Chốt giá được chưa?",
      body: `Bạn đã gọi ${[...new Set(l.map((c) => c.to?.full_name ?? "bên kia"))].slice(0, 3).join(", ")}. Chốt rồi thì ghi giá lại cho khỏi quên.`,
      url: "/trang-chu",
      dedupe: `goi:${todayVN()}`,
    })),
  );
}

/** Mai tới ngày cân hàng: nhắc cả hai bên. */
async function queueWeigh(admin: SupabaseClient) {
  const day = todayVN(1);
  const { data, error } = await admin
    .from("produce_offers")
    .select("id, buyer_id, farmer_id, off_name, crop_label, price_per_kg, truck, delivery_id, listing:produce_listings(crop_label), request:buy_requests(crop_label), buyer:profiles!produce_offers_buyer_id_fkey(full_name, vehicles, haul_on, buy_truck), farmer:profiles!produce_offers_farmer_id_fkey(full_name)")
    .eq("status", "accepted")
    .eq("pickup_date", day)
    .is("weigh_state", null)
    .limit(5000);
  if (error) throw error;
  type D = { id: string; buyer_id: string; farmer_id: string | null; off_name: string | null; crop_label: string | null; price_per_kg: number; listing: { crop_label: string } | null; request: { crop_label: string } | null; truck: "buyer" | "farmer" | null; delivery_id: string | null; buyer: { full_name: string | null; vehicles: string[]; haul_on: boolean; buy_truck: boolean | null } | null; farmer: { full_name: string | null } | null };
  const rows: Row[] = [];
  for (const d of (data ?? []) as unknown as D[]) {
    const crop = (d.listing ?? d.request)?.crop_label ?? d.crop_label ?? "hàng";
    const body = `${crop}, chốt ${d.price_per_kg.toLocaleString("vi-VN")}đ một ký. ${weekdayVN(day)} ${dayMonth(day)} (${lunarShort(day)}).`;
    const base = { kind: "deal", url: `/cho/don/${d.id}`, dedupe: `can:${d.id}:${day}`, body };
    const seller = d.farmer?.full_name ?? d.off_name ?? "chủ ruộng";
    const noDriver = !d.delivery_id && (d.truck ?? (buyerHasTruck(d.buyer) ? "buyer" : "farmer")) === "buyer";
    rows.push({ ...base, user_id: d.buyer_id, title: noDriver ? `🚚 Mai lấy hàng của ${seller}, chưa có người đi lấy` : `⚖ Mai cân hàng của ${seller}` });
    if (d.farmer_id) rows.push({ ...base, user_id: d.farmer_id, title: `⚖ Mai ${d.buyer?.full_name ?? "thương lái"} tới cân hàng` });
  }
  return push(admin, rows);
}

/** Mai đi lấy hàng: nhắc người được nơi mua giao chở (tài xế, nhân viên). */
async function queuePickups(admin: SupabaseClient) {
  const day = todayVN(1);
  const { data, error } = await admin
    .from("deliveries")
    .select("id, driver_id, ship_time, to_place, buyer:profiles!deliveries_buyer_id_fkey(full_name)")
    .eq("state", "cho")
    .eq("ship_date", day)
    .not("driver_id", "is", null)
    .limit(5000);
  if (error) throw error;
  type P = { id: string; driver_id: string; ship_time: string | null; to_place: string | null; buyer: { full_name: string | null } | null };
  return push(
    admin,
    ((data ?? []) as unknown as P[]).map((d) => ({
      user_id: d.driver_id,
      kind: "giao",
      title: `🚚 Mai bạn đi lấy hàng cho ${d.buyer?.full_name ?? "thương lái"}`,
      body: `${[d.ship_time, d.to_place ? `chở về ${d.to_place}` : null].filter(Boolean).join(", ")}. ${weekdayVN(day)} ${dayMonth(day)} (${lunarShort(day)}).`,
      url: `/giao-hang/${d.id}`,
      dedupe: `giao:${d.id}:${day}`,
    })),
  );
}

/** Mai có chuyến chở: nhắc người có xe. */
async function queueTrips(admin: SupabaseClient) {
  const day = todayVN(1);
  const [app, own] = await Promise.all([
    admin.from("haul_trips").select("id, driver_id, goods, from_place, trip_time, owner:profiles!haul_trips_owner_id_fkey(full_name)").eq("status", "booked").eq("trip_date", day).not("driver_id", "is", null).limit(5000),
    admin.from("own_trips").select("id, owner_id, goods, from_place, trip_time, who").eq("trip_date", day).is("done_at", null).limit(5000),
  ]);
  if (app.error || own.error) throw app.error ?? own.error;
  type T = { at: SlotItem; user: string; goods: string; from_place: string | null; trip_time: string | null; who: string | null };
  const times = await loadTimes(admin, [...(app.data ?? []), ...(own.data ?? [])].map((t) => t.id as string));
  const at = (user: string, kind: SlotKind, id: string, said: string | null) => slotItem(`${kind}:${id}`, times.get(`${user}:${kind}:${id}`) ?? { ...NO_SLOT, shift: shiftFromText(said) });
  const all: T[] = [
    ...((app.data ?? []) as unknown as { id: string; driver_id: string; goods: string; from_place: string; trip_time: string | null; owner: { full_name: string | null } | null }[]).map((t) => ({ ...t, at: at(t.driver_id, "trip", t.id, t.trip_time), user: t.driver_id, who: t.owner?.full_name ?? null })),
    ...((own.data ?? []) as { id: string; owner_id: string; goods: string; from_place: string | null; trip_time: string | null; who: string | null }[]).map((t) => ({ ...t, at: at(t.owner_id, "own_trip", t.id, t.trip_time), user: t.owner_id })),
  ];
  const by = new Map<string, T[]>();
  for (const t of all) by.set(t.user, [...(by.get(t.user) ?? []), t]);
  for (const l of by.values()) l.sort((a, b) => byTime(a.at, b.at));
  return push(
    admin,
    [...by].map(([user_id, l]) => ({
      user_id,
      kind: "trip_tomorrow",
      title: l.length > 1 ? `🚚 Mai bạn có ${l.length} chuyến` : `🚚 Mai bạn chở hàng${l[0].who ? ` cho ${l[0].who}` : ""}`,
      body: `${warnOf(l.map((t) => t.at))}${l.map((t) => [t.goods, t.at.start != null ? formatTime(t.at.start) : t.trip_time?.toLowerCase(), t.from_place ? `lấy ở ${t.from_place}` : null].filter(Boolean).join(", ")).join("; ")}. ${weekdayVN(day)} ${dayMonth(day)} (${lunarShort(day)}).`,
      url: `/lich-cho?ngay=${day}`,
      dedupe: `cho:${day}`,
    })),
  );
}

/** Việc chạy 6 giờ chiều giờ VN (Vercel Cron, xem vercel.json): nhắc việc, chuyến chở, ngày cân của ngày mai và cuộc gọi chưa ghi lại. */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) return Response.json({ error: "unauthorized" }, { status: 401 });
  const admin = createAdminClient();
  if (!admin) return Response.json({ error: "SUPABASE_SECRET_KEY chưa cấu hình" }, { status: 500 });
  try {
    const [tomorrow, calls, weigh, trips, pickups] = await Promise.all([queueTomorrow(admin), queueCalls(admin), queueWeigh(admin), queueTrips(admin), queuePickups(admin)]);
    return Response.json({ tomorrow, calls, weigh, trips, pickups, push: await deliverPush() });
  } catch (e) {
    console.error("[cron] nhắc buổi chiều", e);
    return Response.json({ error: "Không nhắc được" }, { status: 500 });
  }
}
