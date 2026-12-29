/** Giống của lô hàng: lấy ở đâu, trồng lại vụ thứ mấy (migration 0036). Chủ ruộng tự khai. */
import { formatQty } from "./market";

export type Seed = { seed_from: string | null; seed_times: number | null; seed_kg: number | null; seed_photos: string[] };
export const SEED_COLUMNS = "seed_from, seed_times, seed_kg, seed_photos";

/** Giống để lại trồng nhiều vụ thì gốc nhỏ, lá yếu, dễ bệnh: người mua cần biết vụ thứ mấy. */
export const SEED_TIMES = [
  { value: 1, label: "Giống mới lấy về", sub: "trồng vụ đầu" },
  { value: 2, label: "Vụ thứ 2", sub: "để giống lại 1 lần" },
  { value: 3, label: "Vụ thứ 3", sub: "để giống lại 2 lần" },
  { value: 4, label: "Vụ thứ 4 trở lên", sub: "để giống lại nhiều lần" },
] as const;
export const seedTimes = (n: number | null | undefined) => SEED_TIMES.find((x) => x.value === n) ?? null;
export const hasSeed = (s: Partial<Seed>) => !!(s.seed_from || s.seed_times || s.seed_kg || s.seed_photos?.length);

/** Một dòng cho thẻ tin bán: "Giống mới lấy về, từ Bình Tân". */
export const seedLine = (s: Partial<Seed>) => {
  const t = s.seed_times === 1 ? "Giống mới lấy về" : s.seed_times ? `Giống trồng lại, ${seedTimes(s.seed_times)!.label.toLowerCase()}` : null;
  return [t ?? (s.seed_from ? "Giống" : null), s.seed_from && `${t ? "từ" : "lấy ở"} ${s.seed_from}`].filter(Boolean).join(t ? ", " : " ") || null;
};
export const seedKg = (kg: number | null | undefined) => (kg ? formatQty(Number(kg)) : null);
