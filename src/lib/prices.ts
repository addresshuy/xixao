/** Giá nông sản tham khảo: số tổng hợp từ price_board / price_detail (migration 0020). */
import { CROPS, CUSTOM_SUGGESTIONS, findCrop } from "./crops";
import { norm } from "./pests";

/** Bán kính "gần tôi" và số ngày tính giá hiện tại. */
export const PRICE_KM = 30;
export const PRICE_DAYS = 7;

export type PriceCrop = { value: string; icon: string; label: string; custom?: boolean };

/** Khoá không dấu cho tên nông sản: "Cam sành" → "cam_sanh". */
const slug = (s: string) => norm(s).replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
/** So tên không dấu, bỏ khoảng trắng: "Sa pô" = "sapo". */
export const sameName = (a: string, b: string) => norm(a).replace(/[^a-z0-9]/g, "") === norm(b).replace(/[^a-z0-9]/g, "");

/** Nông sản hay bán ở miền Tây, ngoài 7 cây có lịch mùa vụ. [tên, hình, tên gọi khác] */
const MORE: [string, string, string[]?][] = [
  ["Dừa", "🥥", ["dừa xiêm", "dừa khô"]],
  ["Cam sành", "🍊", ["cam"]],
  ["Chanh", "🍋", ["chanh không hạt"]],
  ["Mía", "🎋"],
  ["Nhãn", "🧺"],
  ["Chôm chôm", "🧺"],
  ["Măng cụt", "🧺"],
  ["Vú sữa", "🧺"],
  ["Mãng cầu", "🧺", ["na"]],
  ["Ổi", "🍐"],
  ["Dưa lưới", "🍈"],
  ["Cà tím", "🍆"],
  ["Cà rốt", "🥕"],
  ["Bắp cải", "🥬"],
  ["Mồng tơi", "🥬"],
  ["Rau má", "🌿"],
  ["Sả", "🌿"],
  ["Gừng", "🫚"],
  ["Hành tím", "🧅"],
  ["Tỏi", "🧄"],
  ["Khoai môn", "🥔"],
  ["Đậu xanh", "🫛"],
  ["Nấm rơm", "🍄"],
  ["Cà phê", "☕"],
  ["Tiêu", "🧺", ["hồ tiêu"]],
];

/**
 * Danh sách nông sản có bảng giá: 7 cây trong lịch mùa vụ, cây gợi ý khi thêm "Cây khác", và vài loại hay bán.
 * Loại không có trong danh sách: bà con tự gõ tên, khoá là "x:" + tên (xem customPriceKey).
 */
export const PRICE_CATALOG: (PriceCrop & { aka?: string[] })[] = (() => {
  const out: (PriceCrop & { aka?: string[] })[] = CROPS.map((c) => ({ value: c.value, icon: c.icon, label: c.label }));
  const add = (label: string, icon: string, aka?: string[]) => {
    if (out.some((c) => sameName(c.label, label))) return;
    out.push({ value: slug(label), icon, label, aka });
  };
  for (const s of CUSTOM_SUGGESTIONS) add(s.label, s.icon);
  for (const [label, icon, aka] of MORE) add(label, icon, aka);
  return out;
})();
/** 7 cây có lịch mùa vụ: luôn có trong bảng giá. */
export const PRICE_CROPS = PRICE_CATALOG.filter((c) => findCrop(c.value));
/** Thứ tự mặc định cho 6 ô thông dụng ở trang báo giá. */
export const COMMON_PRICE_CROPS = ["lua", "xoai", "khoai_lang", "bap", "rau_muong", "cai", "mit", "dua_hau", "thanh_long", "sau_rieng"];

const CUSTOM = /^x:(\S.{0,28}\S)$/;

/** Loại nông sản theo khoá: có trong danh sách, hoặc loại bà con tự gõ ("x:Sa pô"). */
export function priceCrop(v: string): PriceCrop | null {
  const c = PRICE_CATALOG.find((x) => x.value === v);
  if (c) return c;
  const m = CUSTOM.exec(v);
  return m && !/[\n<>]/.test(m[1]) ? { value: v, icon: "🧺", label: m[1], custom: true } : null;
}

/** Tìm nông sản theo tên gõ vào: trong danh sách (cả tên gọi khác) rồi tới loại bà con đã thêm. */
export function findPriceCropByName(name: string, customs: PriceCrop[] = []): PriceCrop | null {
  if (!name.trim()) return null;
  return (
    PRICE_CATALOG.find((c) => sameName(c.label, name) || c.aka?.some((a) => sameName(a, name))) ??
    customs.find((c) => sameName(c.label, name)) ??
    null
  );
}

/** Khoá cho loại tự gõ, viết hoa chữ đầu: " sa  pô " → "x:Sa pô". Trả null nếu tên không hợp lệ. */
export function customPriceKey(name: string): string | null {
  const t = name.replace(/\s+/g, " ").trim();
  if (t.length < 2 || t.length > 30 || /[<>:]/.test(t) || !/\p{L}/u.test(t)) return null;
  return "x:" + t[0].toLocaleUpperCase("vi") + t.slice(1);
}

/** Đường dẫn trang giá của 1 loại (khoá tự gõ có dấu, khoảng trắng). */
export const priceHref = (crop: string) => `/gia/${encodeURIComponent(crop)}`;
/** Khoá lấy từ đường dẫn: Next có thể để nguyên %xx. */
export const cropFromParam = (p: string) => {
  try {
    return decodeURIComponent(p);
  } catch {
    return p;
  }
};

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
/** Khoảng giá làm tròn 100đ: "Từ 8.110đ" → "Từ 8.100đ" cho dễ đọc. */
export const vnd100 = (n: number) => vnd(Math.round(n / 100) * 100);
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
  if (r.ask_median != null) return { price: r.ask_median, low: null, high: null, note: `giá chào bán, ${r.ask_n} tin` };
  return null;
}

export function sourceNote(r: Pick<BoardRow, "reporters" | "deals">) {
  return [r.reporters ? `${r.reporters} bà con báo` : "", r.deals ? `${r.deals} đơn chốt` : ""].filter(Boolean).join(", ");
}

export const REPORT_ERRORS: Record<string, string> = {
  not_allowed: "Chỉ nông dân và chợ, bách hoá mới báo giá được.",
  bad_crop: "Chọn loại nông sản.",
  bad_price: "Giá chưa đúng. Gõ 7,2 là 7.200đ một ký.",
  too_many: "Hôm nay bạn đã báo nhiều loại rồi, mai báo tiếp nhé.",
  banned: "Tài khoản đang bị khoá.",
};
