/** Giá nông sản tham khảo: số tổng hợp từ price_board / price_detail (migration 0020). */
import { CROPS, findCrop } from "./crops";

/** Bán kính "gần tôi" và số ngày tính giá hiện tại. */
export const PRICE_KM = 30;
export const PRICE_DAYS = 7;

/** Các loại có bảng giá: cây trong lịch mùa vụ (không có "Cây khác" vì tên tự gõ không gộp được). */
export const PRICE_CROPS = CROPS.map((c) => ({ value: c.value, icon: c.icon, label: c.label }));
export const priceCrop = (v: string) => (findCrop(v) ? PRICE_CROPS.find((c) => c.value === v) ?? null : null);

export type BoardRow = {
  crop: string;
  median: number | null; // giá tham khảo = trung vị tin bà con báo + giá đã chốt
  low: number | null;
  high: number | null;
  reporters: number;
  deals: number;
  last_at: string | null;
  prev_median: number | null; // kỳ trước (để so lên / xuống)
  ask_median: number | null; // giá chào bán trên chợ
  ask_n: number;
};

export type PriceDetail = {
  days: { day: string; median: number; n: number }[];
  recent: { src: "bao" | "chot" | "chao"; price: number; at: string; variety: string | null; commune: string | null }[];
};

export const SRC_LABEL = { bao: "Bà con báo", chot: "Đã chốt trên chợ", chao: "Chào bán trên chợ" } as const;

/** 7.200đ, 12.500đ */
export const vnd = (n: number) => `${n.toLocaleString("vi-VN")}đ`;
/** 7,2 (ngàn) để điền vào ô giá */
export const thousands = (n: number) => String(n / 1000).replace(".", ",");

/** Lên / xuống so với kỳ trước, bỏ qua thay đổi dưới 2%. */
export function trend(cur: number | null, prev: number | null) {
  if (cur == null || prev == null || prev === 0) return null;
  const pct = Math.round(((cur - prev) / prev) * 100);
  if (Math.abs(pct) < 2) return { dir: "flat" as const, pct: 0, text: "Đứng giá" };
  return pct > 0 ? { dir: "up" as const, pct, text: `▲ Tăng ${pct}%` } : { dir: "down" as const, pct, text: `▼ Giảm ${-pct}%` };
}

/** Giá tham khảo của 1 loại để gợi ý (thửa ruộng, đăng bán): ưu tiên giá báo/chốt, không có thì giá chào bán. */
export function refOf(rows: BoardRow[], crop: string) {
  const r = rows.find((x) => x.crop === crop);
  if (!r) return null;
  if (r.median != null) return { price: r.median, low: r.low, high: r.high, note: sourceNote(r) };
  if (r.ask_median != null) return { price: r.ask_median, low: null, high: null, note: `giá chào bán · ${r.ask_n} tin` };
  return null;
}

export function sourceNote(r: Pick<BoardRow, "reporters" | "deals">) {
  return [r.reporters ? `${r.reporters} bà con báo` : "", r.deals ? `${r.deals} đơn chốt` : ""].filter(Boolean).join(" · ");
}

export const REPORT_ERRORS: Record<string, string> = {
  not_allowed: "Chỉ nông dân và thương lái mới báo giá được.",
  bad_crop: "Chọn loại nông sản.",
  bad_price: "Giá chưa đúng. Gõ 7,2 là 7.200đ/ký.",
  too_many: "Hôm nay bạn đã báo nhiều loại rồi, mai báo tiếp nhé.",
  banned: "Tài khoản đang bị khoá.",
};
