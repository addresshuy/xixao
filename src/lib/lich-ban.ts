import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { NO_SLOT, shiftFromText, type Slot, type SlotItem, type SlotKind } from "./gio";
import { todayVN } from "./constants";
import { inCalendar, loadWork, type MyJobState, type WorkEntry } from "./lich";
import { loadTrips, type TripEntry } from "./lich-cho";

export type Slots = Map<string, Slot>;

/** Giờ mình đã ghi cho từng việc, từng chuyến. */
export async function loadSlots(supabase: SupabaseClient, userId: string): Promise<Slots> {
  const { data } = await supabase.from("work_times").select("kind, ref, shift, start_min, dur_min").eq("user_id", userId).order("updated_at", { ascending: false }).limit(1000);
  return new Map(((data ?? []) as { kind: SlotKind; ref: string; shift: Slot["shift"]; start_min: number | null; dur_min: number | null }[]).map((r) => [`${r.kind}:${r.ref}`, { shift: r.shift, start: r.start_min, dur: r.dur_min }]));
}

const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

export function workItem(e: WorkEntry, slots: Slots): SlotItem {
  const ref = `${e.kind === "app" ? "job" : "own_job"}:${e.id}` as const;
  return { ...(slots.get(ref) ?? NO_SLOT), ref, date: e.date, name: `${lower(e.title)}${e.who ? ` cho ${e.who}` : ""}`, who: e.who, phone: e.phone, lat: e.lat, lng: e.lng, sure: e.state === "booked", dayPaid: e.unit === "ngay" };
}

export function tripItem(e: TripEntry, slots: Slots): SlotItem {
  const ref = `${e.kind === "app" ? "trip" : "own_trip"}:${e.id}` as const;
  const s = slots.get(ref) ?? NO_SLOT;
  return { ...s, shift: s.shift ?? shiftFromText(e.time), ref, date: e.date, name: `chở ${lower(e.goods)}${e.who ? ` cho ${e.who}` : ""}`, who: e.who, phone: e.phone, lat: e.lat, lng: e.lng, sure: e.state === "booked" || e.state === "wait", dayPaid: false };
}

/** Mọi việc và chuyến còn phải làm từ `from` tới `to`: vừa đi làm vừa chở hàng thì coi chung một ngày. */
export async function loadBusy(supabase: SupabaseClient, userId: string, from: string, to = "2999-12-31"): Promise<SlotItem[]> {
  const [work, trips, slots] = await Promise.all([loadWork(supabase, userId, from, to), loadTrips(supabase, userId, from, to), loadSlots(supabase, userId)]);
  return [...work.filter(inCalendar).map((e) => workItem(e, slots)), ...trips.filter((e) => e.state !== "done").map((e) => tripItem(e, slots))];
}

export type MyCalls = { of: (jobId: string) => MyJobState; clash: (job: { id: string; work_date: string }) => SlotItem[] };

/** Các tin mình đã gọi: trạng thái từng tin, và "ngày đó đã hẹn làm, hẹn chở gì" để nhắc trùng lịch. */
export async function loadMyCalls(supabase: SupabaseClient, userId: string): Promise<MyCalls> {
  const today = todayVN();
  const [work, trips, slots] = await Promise.all([loadWork(supabase, userId, today, "2999-12-31"), loadTrips(supabase, userId, today, "2999-12-31"), loadSlots(supabase, userId)]);
  const list = work.filter((e) => e.state !== "off");
  const byJob = new Map(list.filter((e) => e.kind === "app").map((e) => [e.id, { status: e.confirmed ? "chosen" : "pending", booked: e.state === "booked" }]));
  const busy = [...list.map((e) => workItem(e, slots)), ...trips.filter((e) => e.state !== "done").map((e) => tripItem(e, slots))].filter((x) => x.sure);
  return {
    of: (id) => byJob.get(id) ?? null,
    clash: (job) => busy.filter((x) => x.date === job.work_date && x.ref !== `job:${job.id}`),
  };
}
