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
  return `${Math.round(kg).toLocaleString("vi-VN")} kg`;
}

const CONG_PER_UNIT = { cong: 1, ha: 10, m2: 0.001 } as const;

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
