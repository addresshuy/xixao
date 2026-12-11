import { buildPlan, daysBetween, findCrop, type PlanItem } from "./crops";
import { todayVN } from "./constants";

export type Plot = {
  id: string;
  name: string;
  crop: string;
  area: number | null;
  area_unit: "cong" | "ha" | "m2";
  start_date: string;
  harvest_date: string;
  done_tasks: string[];
  lat: number | null;
  lng: number | null;
  note: string | null;
  status: "growing" | "harvested";
  price_per_kg: number | null;
  price_date: string | null;
  expected_kg: number | null;
};

export const PLOT_COLUMNS =
  "id, name, crop, area, area_unit, start_date, harvest_date, done_tasks, lat, lng, note, status, price_per_kg, price_date, expected_kg";

export const AREA_UNITS = { cong: "công", ha: "ha", m2: "m²" } as const;

export function formatArea(p: Pick<Plot, "area" | "area_unit">) {
  if (p.area == null) return null;
  return `${String(Number(p.area)).replace(".", ",")} ${AREA_UNITS[p.area_unit]}`;
}

/** "còn 3 ngày", "hôm nay", "trễ 2 ngày", "đã qua". */
export function relativeDay(iso: string, done = false) {
  const n = daysBetween(todayVN(), iso);
  if (n === 0) return "Hôm nay";
  if (n === 1) return "Ngày mai";
  if (n > 0) return `Còn ${n} ngày`;
  return done ? `${-n} ngày trước` : `Trễ ${-n} ngày`;
}

export function plotProgress(p: Plot) {
  const total = Math.max(1, daysBetween(p.start_date, p.harvest_date));
  const gone = daysBetween(p.start_date, todayVN());
  return Math.min(100, Math.max(0, Math.round((gone / total) * 100)));
}

export function planOf(p: Plot): PlanItem[] {
  const crop = findCrop(p.crop);
  return crop ? buildPlan(crop, p.start_date, p.harvest_date, p.done_tasks) : [];
}

/** Việc chưa làm, từ 7 ngày trước tới `days` ngày tới, sắp theo ngày. */
export function upcomingTasks(plots: Plot[], days = 14) {
  const today = todayVN();
  return plots
    .filter((p) => p.status === "growing")
    .flatMap((p) => planOf(p).map((t) => ({ plot: p, task: t })))
    .filter(({ task }) => {
      const n = daysBetween(today, task.date);
      return !task.done && n >= -7 && n <= days;
    })
    .sort((a, b) => a.task.date.localeCompare(b.task.date));
}

/** Link tới form đăng việc, điền sẵn theo việc trong kế hoạch. */
export function findWorkersHref(plot: Plot, task: PlanItem) {
  const q = new URLSearchParams({ loai: task.job ?? "", ngay: task.date, thua: plot.id });
  if (task.workers) q.set("so", String(task.workers));
  return `/dang-viec?${q.toString()}`;
}
