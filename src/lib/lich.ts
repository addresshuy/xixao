/** Lịch làm của người đi làm: việc đã gọi / đã hẹn trên app, cộng việc hẹn ngoài app tự ghi. */
import type { SupabaseClient } from "@supabase/supabase-js";
import { SKILLS, todayVN } from "./constants";
import { contactPhone } from "./help";
import { jobTitle } from "./job-note";

/** Mình đã gọi tin này chưa, đã hẹn làm chưa. */
export type MyJobState = { status: string; booked: boolean } | null;

/** Đã hẹn làm; đã gọi mà chưa chốt; tin đã đủ người hoặc bị đóng; qua ngày mà chưa hẹn; đã thôi. */
export type WorkState = "booked" | "open" | "full" | "past" | "off";

export type WorkEntry = {
  key: string;
  /** app: gọi từ tin việc; own: tự ghi. */
  kind: "app" | "own";
  /** id tin việc (app) hoặc id dòng tự ghi (own). */
  id: string;
  date: string;
  title: string;
  icon: string;
  who: string | null;
  toId: string | null;
  phone: string | null;
  place: string | null;
  lat: number | null;
  lng: number | null;
  amount: number | null;
  unit: string | null;
  swap: boolean;
  state: WorkState;
  /** Bên thuê đã bấm "Đã hẹn người này". */
  confirmed: boolean;
  paid: boolean;
  calledAt: string;
};

export const OWN_COLUMNS = "id, work_date, title, who, phone, place, amount, paid_at, created_at";

type AppRow = {
  status: string;
  worker_booked_at: string | null;
  paid_at: string | null;
  created_at: string;
  job: {
    id: string;
    owner_id: string;
    job_type: string;
    work_date: string;
    commune: string;
    lat: number | null;
    lng: number | null;
    wage_amount: number | null;
    wage_unit: string | null;
    pay_kind: string;
    note: string | null;
    status: string;
    for_name: string | null;
    for_phone: string | null;
    owner: { full_name: string | null; phone: string | null } | null;
  } | null;
};

/** Mọi việc của mình từ ngày `from` tới `to` (gồm cả hai đầu), sớm trước. */
export async function loadWork(supabase: SupabaseClient, userId: string, from: string, to: string): Promise<WorkEntry[]> {
  const [apps, own] = await Promise.all([
    supabase
      .from("applications")
      .select(
        "status, worker_booked_at, paid_at, created_at, job:jobs!inner(id, owner_id, job_type, work_date, commune, lat, lng, wage_amount, wage_unit, pay_kind, note, status, for_name, for_phone, owner:profiles!jobs_owner_id_fkey(full_name, phone))",
      )
      .eq("worker_id", userId)
      .gte("job.work_date", from)
      .lte("job.work_date", to)
      .limit(500),
    supabase.from("own_jobs").select(OWN_COLUMNS).eq("owner_id", userId).gte("work_date", from).lte("work_date", to).limit(500),
  ]);
  const out: WorkEntry[] = [];
  for (const a of (apps.data ?? []) as unknown as AppRow[]) {
    const j = a.job;
    if (!j) continue;
    const s = SKILLS.find((x) => x.value === j.job_type);
    const live = a.status === "pending" || a.status === "later";
    const state: WorkState =
      a.status === "chosen" || (live && a.worker_booked_at) ? "booked" : !live ? "off" : j.work_date < todayVN() || j.status === "expired" ? "past" : j.status === "open" ? "open" : "full";
    out.push({
      key: `a${j.id}`,
      kind: "app",
      id: j.id,
      date: j.work_date,
      title: jobTitle(j, s?.label ?? "Việc đồng áng"),
      icon: s?.icon ?? "🧑‍🌾",
      who: j.for_name ?? j.owner?.full_name ?? null,
      toId: j.owner_id,
      phone: contactPhone(j.for_phone, j.owner?.phone) ?? null,
      place: j.commune,
      lat: j.lat,
      lng: j.lng,
      amount: j.wage_amount,
      unit: j.wage_unit,
      swap: j.pay_kind === "doi_cong",
      state,
      confirmed: a.status === "chosen",
      paid: !!a.paid_at,
      calledAt: a.created_at,
    });
  }
  type Own = { id: string; work_date: string; title: string; who: string | null; phone: string | null; place: string | null; amount: number | null; paid_at: string | null; created_at: string };
  for (const o of (own.data ?? []) as Own[]) {
    out.push({
      key: `o${o.id}`,
      kind: "own",
      id: o.id,
      date: o.work_date,
      title: o.title,
      icon: "📅",
      who: o.who,
      toId: null,
      phone: o.phone,
      place: o.place,
      lat: null,
      lng: null,
      amount: o.amount == null ? null : Number(o.amount),
      unit: "tron_goi",
      swap: false,
      state: "booked",
      confirmed: false,
      paid: !!o.paid_at,
      calledAt: o.created_at,
    });
  }
  return out.sort((x, y) => x.date.localeCompare(y.date) || Number(y.state === "booked") - Number(x.state === "booked"));
}

/** Việc tính là đang có trong lịch (đã hẹn, hoặc đã gọi mà tin còn mở). */
export const inCalendar = (e: Pick<WorkEntry, "state">) => e.state === "booked" || e.state === "open";

/** Việc đã làm: đã hẹn và tới ngày hôm nay trở về trước. */
export const isDone = (e: Pick<WorkEntry, "state" | "date">, today = todayVN()) => e.state === "booked" && e.date < today;

/** Tiền công tính ngay được (trả theo ngày, buổi, trọn gói); theo giờ, theo ký thì chưa biết tổng. */
export const countable = (e: Pick<WorkEntry, "amount" | "unit">) => e.amount != null && ["ngay", "buoi", "tron_goi"].includes(e.unit ?? "");

/** Tin việc còn thiếu mấy người: id → số người. */
export async function loadSpots(supabase: SupabaseClient, ids: string[]) {
  if (!ids.length) return new Map<string, number>();
  const { data } = await supabase.rpc("job_spots", { p_jobs: ids.slice(0, 200) });
  return new Map(((data ?? []) as { job_id: string; spots: number }[]).map((r) => [r.job_id, r.spots]));
}

export type MyCalls = { of: (jobId: string) => MyJobState; clash: (job: { id: string; work_date: string }) => string | null };

/** Các tin mình đã gọi: trạng thái từng tin, và "ngày đó đã hẹn làm cho ai" để nhắc trùng lịch. */
export async function loadMyCalls(supabase: SupabaseClient, userId: string): Promise<MyCalls> {
  const today = todayVN();
  const list = (await loadWork(supabase, userId, today, "2999-12-31")).filter((e) => e.state !== "off");
  const byJob = new Map(list.filter((e) => e.kind === "app").map((e) => [e.id, { status: e.confirmed ? "chosen" : "pending", booked: e.state === "booked" }]));
  return {
    of: (id) => byJob.get(id) ?? null,
    clash: (job) => {
      const other = list.find((e) => e.state === "booked" && e.date === job.work_date && e.id !== job.id);
      return other ? (other.who ?? other.title) : null;
    },
  };
}
