import { findCrop } from "./crops";

/** 10000 -> "10.000đ" */
export function formatVND(n: number) {
  return `${Math.round(n).toLocaleString("vi-VN")}đ`;
}

/** Số tiền gọn cho người lớn tuổi đọc: "850 ngàn", "15 triệu", "1,2 tỷ". */
export function formatMoneyShort(n: number) {
  const fmt = (x: number) => (Math.round(x * 10) / 10).toString().replace(".", ",");
  if (n >= 1e9) return `${fmt(n / 1e9)} tỷ`;
  if (n >= 1e6) return `${fmt(n / 1e6)} triệu`;
  if (n >= 1e3) return `${Math.round(n / 1e3)} ngàn`;
  return formatVND(n);
}

export function formatKg(kg: number) {
  if (kg >= 1000) return `${(Math.round(kg / 100) / 10).toString().replace(".", ",")} tấn`;
  return `${Math.round(kg).toLocaleString("vi-VN")} ký`;
}

export const CONG_PER_UNIT = { cong: 1, ha: 10, m2: 0.001 } as const;

/** Sản lượng ước tính theo diện tích và loại cây (mức tham khảo). */
export function estimateKg(crop: string, area: number | null, unit: keyof typeof CONG_PER_UNIT) {
  const c = findCrop(crop);
  if (!c || area == null) return null;
  return Math.round(area * CONG_PER_UNIT[unit] * c.yieldPerCong);
}

/**
 * Giá người dùng gõ, tính theo ngàn đồng/kg như cách nói ngoài chợ:
 * "10" -> 10.000đ, "6,5" -> 6.500đ. Gõ đủ số ("10000", "10.000") thì hiểu là đồng.
 */
export function parsePriceInput(raw: string): number | null | "invalid" {
  const s = raw.trim();
  if (s === "") return null;
  const full = s.replace(/[.\s]/g, "").replace(/đ$/i, "");
  if (/^\d{4,}$/.test(full)) return Number(full);
  const n = Number(s.replace(",", "."));
  if (!Number.isFinite(n) || n < 0 || n > 10000) return "invalid";
  return Math.round(n * 1000);
}

export function plotValue(p: { price_per_kg: number | null; expected_kg: number | null }) {
  if (p.price_per_kg == null || p.expected_kg == null) return null;
  return p.price_per_kg * Number(p.expected_kg);
}

/**
 * Số tiền người dùng gõ, theo cách nói quen: "500" = 500 ngàn, "1,5tr" / "1,5 triệu" = 1.500.000đ,
 * gõ đủ số ("350000", "350.000") thì hiểu là đồng.
 */
export function parseMoneyInput(raw: string): number | null | "invalid" {
  const s = raw.trim().toLowerCase();
  if (s === "") return null;
  const m = s.match(/^([\d.,\s]+)\s*(tr|triệu|trieu|t|k|ngàn|ngan|nghìn|đ|d)?$/);
  if (!m) return "invalid";
  const unit = m[2] ?? "";
  const digits = m[1].replace(/\s/g, "");
  if (unit === "đ" || unit === "d" || (!unit && /^\d{1,3}([.]\d{3})+$/.test(digits)) || (!unit && /^\d{4,}$/.test(digits)))
    return Number(digits.replace(/[.,]/g, ""));
  const n = Number(digits.replace(",", "."));
  if (!Number.isFinite(n) || n < 0) return "invalid";
  const mul = ["tr", "triệu", "trieu", "t"].includes(unit) ? 1e6 : 1e3;
  const v = Math.round(n * mul);
  return v > 1e11 ? "invalid" : v;
}

/**
 * Ô tiền tính theo triệu ("5" = 5 triệu, "9,6" = 9.600.000đ). Gõ đủ số ("9621640", "9.621.640")
 * thì hiểu là đồng; gõ kèm chữ "ngàn", "triệu" thì theo chữ.
 */
export function parseMillions(raw: string): number | null | "invalid" {
  const s = raw.trim().toLowerCase();
  if (s === "") return null;
  if (!/^[\d.,\s]+$/.test(s) || /^\d{1,3}([.]\d{3})+$/.test(s) || /^\d{4,}$/.test(s)) return parseMoneyInput(s);
  const n = Number(s.replace(/\s/g, "").replace(",", "."));
  if (!Number.isFinite(n) || n < 0) return "invalid";
  return Math.round(n * 1e6);
}

export type MoneyUnit = "ngan" | "trieu";

/**
 * Ô tiền có nút Ngàn / Triệu: "500" + Ngàn = 500.000đ, "1500" + Ngàn = 1.500.000đ, "1,5" + Triệu = 1.500.000đ.
 * Gõ đủ số từ 10.000 trở lên ("350000", "350.000") thì hiểu là đồng; gõ kèm chữ ("2tr") thì theo chữ.
 */
export function parseTypedMoney(raw: string, unit: MoneyUnit): number | null | "invalid" {
  const s = raw.trim();
  if (s === "") return null;
  if (!/^[\d.,\s]+$/.test(s)) return parseMoneyInput(s);
  const full = s.replace(/[.\s]/g, "");
  if (/^\d{1,3}(\.\d{3})+$/.test(s) || /^\d{4,}$/.test(full)) {
    const n = Number(full);
    if (n >= 10_000) return n > 1e11 ? "invalid" : n;
    return n * (unit === "trieu" ? 1e6 : 1e3);
  }
  const n = Number(s.replace(/\s/g, "").replace(",", "."));
  return Number.isFinite(n) ? Math.round(n * (unit === "trieu" ? 1e6 : 1e3)) : "invalid";
}
