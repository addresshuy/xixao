import { parseMoneyInput } from "./money";

export const WAGE_UNITS = [
  { value: "ngay", label: "ngày", long: "một người, một ngày" },
  { value: "buoi", label: "buổi", long: "một người, một buổi" },
  { value: "gio", label: "giờ", long: "một giờ" },
  { value: "cong", label: "công đất", long: "một công đất" },
  { value: "ky", label: "ký", long: "một ký" },
  { value: "tron_goi", label: "trọn gói", long: "trọn gói" },
] as const;

export type WageUnit = (typeof WAGE_UNITS)[number]["value"];

export function isWageUnit(v: string): v is WageUnit {
  return WAGE_UNITS.some((u) => u.value === v);
}

/** "350.000đ" + "một người, một ngày" để hiện trên tin; null nếu chưa nhập. */
export function formatWage(amount: number | null | undefined, unit: string | null | undefined) {
  if (amount == null || !unit) return null;
  const u = WAGE_UNITS.find((x) => x.value === unit);
  return { amount: `${amount.toLocaleString("vi-VN")}đ`, unit: u?.long ?? "" };
}

/**
 * Tiền công gõ như cách nói: "350" hay "350k" = 350.000đ, "1,5tr" = 1.500.000đ,
 * gõ đủ số ("350000", "350.000") thì hiểu là đồng.
 */
export function parseWageInput(raw: string): number | null | "invalid" {
  const v = parseMoneyInput(raw);
  if (v === null || v === "invalid") return v;
  if (v < 1000 || v > 100_000_000) return "invalid";
  return Math.round(v);
}
