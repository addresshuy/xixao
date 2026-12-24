import type { SupabaseClient } from "@supabase/supabase-js";
import { dayMonth, skillLabel, todayVN, weekdayVN } from "@/lib/constants";
import { jobTitle } from "@/lib/job-note";
import { lunarShort } from "@/lib/lunar";
import { deliverPush } from "@/lib/push";
import { createAdminClient } from "@/lib/supabase/admin";

/** Nhắc người đã hẹn làm ngày mai: làm cho ai, việc gì, ở đâu. Mỗi người một thông báo, không gửi trùng. */
async function queueTomorrow(admin: SupabaseClient) {
  const day = todayVN(1);
  const [{ data: apps, error }, { data: own, error: ownError }] = await Promise.all([
    admin
      .from("applications")
      .select("worker_id, status, worker_booked_at, worker:profiles!applications_worker_id_fkey(is_banned), job:jobs!inner(job_type, note, commune, for_name, status, work_date, owner:profiles!jobs_owner_id_fkey(full_name))")
      .eq("job.work_date", day)
      .in("status", ["pending", "later", "chosen"])
      .limit(5000),
    admin.from("own_jobs").select("owner_id, title, who, place").eq("work_date", day).limit(5000),
  ]);
  if (error || ownError) throw error ?? ownError;
  type App = {
    worker_id: string;
    status: string;
    worker_booked_at: string | null;
    worker: { is_banned: boolean } | null;
    job: { job_type: string; note: string | null; commune: string; for_name: string | null; status: string; owner: { full_name: string | null } | null };
  };
  const by = new Map<string, { title: string; who: string | null; place: string | null }[]>();
  const add = (id: string, x: { title: string; who: string | null; place: string | null }) => by.set(id, [...(by.get(id) ?? []), x]);
  for (const a of (apps ?? []) as unknown as App[]) {
    if (a.worker?.is_banned || a.job.status === "hidden" || !(a.status === "chosen" || a.worker_booked_at)) continue;
    add(a.worker_id, { title: jobTitle(a.job, skillLabel(a.job.job_type)), who: a.job.for_name ?? a.job.owner?.full_name ?? null, place: a.job.commune });
  }
  for (const o of own ?? []) add(o.owner_id, o);
  const rows = [...by].map(([user_id, list]) => ({
    user_id,
    kind: "work_tomorrow",
    title: (list.length > 1 ? `📅 Mai bạn có ${list.length} việc` : `📅 Mai bạn làm${list[0].who ? ` cho ${list[0].who}` : ""}`).slice(0, 120),
    body: `${list.map((x) => [x.title, list.length > 1 && x.who ? `cho ${x.who}` : null, x.place ? `ở ${x.place}` : null].filter(Boolean).join(" ")).join("; ")}. ${weekdayVN(day)} ${dayMonth(day)} (${lunarShort(day)}).`.slice(0, 200),
    url: `/lich-lam?ngay=${day}`,
    dedupe: `mai:${day}`,
  }));
  if (!rows.length) return 0;
  const { error: failed } = await admin.from("notifications").upsert(rows, { onConflict: "user_id,dedupe", ignoreDuplicates: true });
  if (failed) throw failed;
  return rows.length;
}

/** Việc chạy 6 giờ chiều giờ VN (Vercel Cron, xem vercel.json): nhắc việc đã hẹn cho ngày mai. */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) return Response.json({ error: "unauthorized" }, { status: 401 });
  const admin = createAdminClient();
  if (!admin) return Response.json({ error: "SUPABASE_SECRET_KEY chưa cấu hình" }, { status: 500 });
  try {
    const tomorrow = await queueTomorrow(admin);
    return Response.json({ tomorrow, push: await deliverPush() });
  } catch (e) {
    console.error("[cron] nhắc việc ngày mai", e);
    return Response.json({ error: "Không nhắc được" }, { status: 500 });
  }
}
