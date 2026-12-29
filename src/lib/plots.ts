import { buildPlan, cropOf, daysBetween, STAGES, type PlanItem } from "./crops";
import { todayVN } from "./constants";

export type Plot = {
  id: string;
  name: string;
  crop: string;
  /** Tên và hình của cây tự thêm (crop = "khac"). */
  crop_name: string | null;
  crop_icon: string | null;
  /** Lịch việc nông dân tự soạn cho cây tự thêm (xem readCustomTasks). */
  custom_tasks: unknown;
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
  variety: unknown;
  share_harvest?: boolean;
  seed_from: string | null;
  seed_times: number | null;
  seed_kg: number | null;
  seed_photos: string[];
};

export const PLOT_COLUMNS =
  "id, name, crop, crop_name, crop_icon, custom_tasks, area, area_unit, start_date, harvest_date, done_tasks, lat, lng, note, status, price_per_kg, price_date, expected_kg, variety, share_harvest, seed_from, seed_times, seed_kg, seed_photos";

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

/**
 * Giai đoạn hiện tại của thửa (chỉ số trong STAGES), theo lịch: việc gần nhất đã tới ngày,
 * nông dân quên tick vẫn thấy đúng. Còn ≤ 7 ngày tới thu hoạch thì là Thu hoạch.
 */
export function plotStage(p: Plot, today = todayVN()) {
  if (p.status === "harvested" || daysBetween(today, p.harvest_date) <= 7) return STAGES.length - 1;
  const plan = planOf(p);
  const key = (plan.filter((t) => t.date <= today).at(-1) ?? plan[0])?.stage ?? "th";
  return Math.max(0, STAGES.findIndex((s) => s.value === key));
}

export function planOf(p: Plot): PlanItem[] {
  return buildPlan(cropOf(p), p.start_date, p.harvest_date, p.done_tasks);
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

/** Link tới form đăng việc, điền sẵn theo một hoặc nhiều việc trong kế hoạch. */
export function findWorkersHref(plot: Pick<Plot, "id">, tasks: PlanItem | PlanItem[]) {
  const list = Array.isArray(tasks) ? tasks : [tasks];
  return `/dang-viec?${new URLSearchParams({ thua: plot.id, viec: list.map((t) => t.key).join(",") }).toString()}`;
}

/** Gộp nhiều việc thành 1 tin: loại việc, ngày sớm nhất, số người, ghi chú liệt kê từng việc. */
export function jobFromTasks(tasks: PlanItem[], today: string) {
  const types = [...new Set(tasks.map((t) => t.job ?? "viec_chung"))];
  const first = [...tasks].sort((a, b) => a.date.localeCompare(b.date))[0];
  const date = first && first.date > today ? first.date : today;
  const workers = Math.max(1, ...tasks.map((t) => t.workers ?? 1));
  return { type: types.length === 1 ? types[0] : "viec_chung", date, workers };
}
