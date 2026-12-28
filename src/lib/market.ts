import { CROPS, findCrop } from "./crops";
import { formatKg } from "./money";

/** Loại nông sản trên chợ: các cây trong lịch mùa vụ + "Loại khác" (gõ tên). */
export const MARKET_CROPS = [
  ...CROPS.map((c) => ({ value: c.value, icon: c.icon, label: c.label })),
  { value: "khac", icon: "🧺", label: "Loại khác" },
];

export function marketCrop(value: string) {
  return MARKET_CROPS.find((c) => c.value === value) ?? null;
}

/** Tên nông sản để đọc lại: "Loại khác" thì lấy tên bà con gõ. */
export const cropLabel = (value: string, other?: string | null) => (value === "khac" && other ? other : (marketCrop(value)?.label ?? other ?? "Nông sản"));

export function cropIcon(value: string) {
  return findCrop(value)?.icon ?? "🧺";
}

/**
 * Chất lượng / chứng nhận. Chủ ruộng chọn những gì hàng mình có; thương lái chọn những gì bắt buộc.
 * `cert`: cần giấy chứng nhận, người mua nên xin xem giấy khi tới lấy hàng.
 */
export const QUALITY = [
  { value: "cach_ly", icon: "⏳", label: "Đã ngưng thuốc đủ ngày", cert: false },
  { value: "nhat_ky", icon: "📒", label: "Có ghi nhật ký phân thuốc", cert: false },
  { value: "loai_1", icon: "⭐", label: "Hàng loại 1 (đẹp, đều)", cert: false },
  { value: "dong_goi", icon: "📦", label: "Đã lựa đều, đóng thùng, đóng bao", cert: false },
  { value: "say_kho", icon: "☀️", label: "Đã phơi / sấy khô", cert: false },
  { value: "vietgap", icon: "✅", label: "VietGAP", cert: true },
  { value: "globalgap", icon: "🌐", label: "GlobalGAP", cert: true },
  { value: "huu_co", icon: "🌱", label: "Hữu cơ", cert: true },
  { value: "ocop", icon: "🏅", label: "OCOP", cert: true },
] as const;

export const qualityLabel = (v: string) => {
  const q = QUALITY.find((x) => x.value === v);
  return q?.label ?? v;
};

/** Yêu cầu chất lượng mà tin bán chưa có (để hiện "Chưa có: VietGAP"). */
export function missingQuality(required: string[], has: string[]) {
  return required.filter((r) => !has.includes(r));
}

export const VEHICLES = [
  { value: "xe_tai", icon: "🚚", label: "Xe tải" },
  { value: "xe_ba_gac", icon: "🚚", label: "Xe ba gác / xe lôi" },
  { value: "xe_may", icon: "🛵", label: "Xe máy" },
  { value: "ghe", icon: "🛶", label: "Ghe / xuồng" },
] as const;

export const PAY_TERMS = [
  { value: "tien_mat", icon: "💵", label: "Tiền mặt khi cân" },
  { value: "chuyen_khoan", icon: "🏦", label: "Chuyển khoản khi cân" },
  { value: "coc", icon: "🤝", label: "Có đặt cọc trước" },
  { value: "tra_sau", icon: "📅", label: "Trả sau vài ngày" },
] as const;

export const FREQUENCIES = [
  { value: "mot_lan", label: "Mua 1 lần" },
  { value: "hang_ngay", label: "Lấy mỗi ngày" },
  { value: "hang_tuan", label: "Lấy hàng tuần" },
  { value: "hang_thang", label: "Lấy hàng tháng" },
  { value: "ca_vu", label: "Bao tiêu cả vụ" },
] as const;

export const frequencyLabel = (v: string) => FREQUENCIES.find((f) => f.value === v)?.label ?? v;

export const LISTING_STATUS_LABEL: Record<string, string> = {
  open: "Đang bán",
  sold: "Đã bán",
  expired: "Hết hạn",
  hidden: "Đã ẩn",
};

export const REQUEST_STATUS_LABEL: Record<string, string> = {
  open: "Đang cần mua",
  closed: "Đã đủ hàng",
  expired: "Hết hạn",
  hidden: "Đã ẩn",
};

export const OFFER_STATUS_LABEL: Record<string, string> = {
  pending: "Chờ trả lời",
  accepted: "Đã chốt",
  declined: "Không đồng ý",
  withdrawn: "Đã rút",
  cancelled: "Đã huỷ",
  done: "Đã giao xong",
  expired: "Quá hạn",
};

/** "12.500đ/kg" hoặc "Thương lượng". */
export function formatPricePerKg(n: number | null | undefined) {
  return n == null ? "Thương lượng" : `${n.toLocaleString("vi-VN")}đ một ký`;
}

export function formatPriceRange(min: number | null, max: number | null) {
  if (min == null && max == null) return "Thương lượng";
  if (min != null && max != null && min !== max) return `${min.toLocaleString("vi-VN")}đ đến ${max.toLocaleString("vi-VN")}đ một ký`;
  return formatPricePerKg(min ?? max);
}

export const formatQty = (kg: number | string) => formatKg(Number(kg));

/**
 * Số lượng gõ như cách nói: "500" = 500 ký, "2 tấn" / "2t" = 2.000 ký, "1,5 tấn" = 1.500 ký.
 * `defaultTon`: ô nhập đang chọn đơn vị tấn.
 */
export function parseQtyInput(raw: string, defaultTon = false): number | null | "invalid" {
  const s = raw.trim().toLowerCase().replace(/\s+/g, " ");
  if (s === "") return null;
  const m = s.match(/^([\d.,]+)\s*(tấn|tan|t|kg|ký|ky|k)?$/);
  if (!m) return "invalid";
  let digits = m[1];
  // "1.500" (dấu chấm hàng nghìn) → 1500; "1,5" → 1.5
  if (/^\d{1,3}(\.\d{3})+$/.test(digits)) digits = digits.replace(/\./g, "");
  const n = Number(digits.replace(",", "."));
  if (!Number.isFinite(n) || n <= 0) return "invalid";
  const ton = m[2] ? ["tấn", "tan", "t"].includes(m[2]) : defaultTon;
  const kg = Math.round(n * (ton ? 1000 : 1) * 10) / 10;
  return kg > 10_000_000 ? "invalid" : kg;
}

/** Đường dẫn công khai của ảnh trong bucket 'produce'. */
export function photoUrl(path: string) {
  return `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/produce/${path}`;
}

export type Listing = {
  id: string;
  owner_id: string;
  plot_id: string | null;
  crop: string;
  crop_label: string;
  variety: string | null;
  quantity_kg: number;
  min_order_kg: number | null;
  price_per_kg: number | null;
  ready_from: string;
  ready_to: string | null;
  quality: string[];
  note: string | null;
  photos: string[];
  district: string | null;
  commune: string;
  lat: number | null;
  lng: number | null;
  status: string;
  created_at: string;
  for_name?: string | null;
  for_phone?: string | null;
  /** Giống: lấy ở đâu, trồng lại vụ thứ mấy, bao nhiêu ký, hình (src/lib/seed.ts). */
  seed_from: string | null;
  seed_times: number | null;
  seed_kg: number | null;
  seed_photos: string[];
};

export const LISTING_COLUMNS =
  "id, owner_id, plot_id, crop, crop_label, variety, quantity_kg, min_order_kg, price_per_kg, ready_from, ready_to, quality, note, photos, district, commune, lat, lng, status, created_at, for_name, for_phone, seed_from, seed_times, seed_kg, seed_photos";

export type BuyRequest = {
  price_at: string;
  id: string;
  buyer_id: string;
  crop: string;
  crop_label: string;
  variety: string | null;
  quantity_kg: number;
  price_min: number | null;
  price_max: number | null;
  need_from: string;
  need_to: string | null;
  frequency: string;
  quality_req: string[];
  quality_note: string | null;
  note: string | null;
  radius_km: number;
  /** Ai lo xe: nơi mua tới lấy, hay chủ ruộng chở tới. Trống là hai bên tính sau. */
  truck: "buyer" | "farmer" | null;
  receive_place: string | null;
  receive_hours: string | null;
  district: string | null;
  commune: string;
  lat: number | null;
  lng: number | null;
  status: string;
  created_at: string;
};

export const REQUEST_COLUMNS =
  "id, buyer_id, crop, crop_label, variety, quantity_kg, price_min, price_max, need_from, need_to, frequency, quality_req, quality_note, note, radius_km, truck, receive_place, receive_hours, district, commune, lat, lng, status, created_at, price_at";

export type Offer = {
  plot_id: string | null;
  photos: string[];
  check_state: "hen" | "dat" | "khong" | null;
  check_on: string | null;
  check_at_farm: boolean | null;
  check_miss: string[];
  check_note: string | null;
  id: string;
  listing_id: string | null;
  request_id: string | null;
  from_id: string;
  to_id: string;
  buyer_id: string;
  farmer_id: string;
  price_per_kg: number;
  quantity_kg: number;
  pickup_date: string;
  terms: string | null;
  status: string;
  created_at: string;
};

export const OFFER_COLUMNS =
  "id, listing_id, request_id, from_id, to_id, buyer_id, farmer_id, price_per_kg, quantity_kg, pickup_date, terms, status, created_at, plot_id, photos, check_state, check_on, check_at_farm, check_miss, check_note";

export type MarketPrice = {
  crop: string;
  label: string;
  ask_median: number | null;
  ask_n: number;
  deal_median: number | null;
  deal_min: number | null;
  deal_max: number | null;
  deal_n: number;
};

/** Lời nhắn khi hàm đề nghị trả về mã lỗi. */
export const OFFER_ERRORS: Record<string, string> = {
  not_buyer: "Chỉ tài khoản Chợ, bách hoá mới hỏi mua được. Đổi vai trò trong Hồ sơ nhé.",
  not_farmer: "Chỉ tài khoản chủ ruộng mới báo có hàng được.",
  not_open: "Tin này không còn mở nữa.",
  own: "Đây là tin của bạn.",
  bad: "Giá, số lượng hoặc ngày chưa đúng. Bạn xem lại nhé.",
  limit: "Bạn đang chờ trả lời 20 đề nghị rồi. Đợi bớt rồi gửi tiếp nhé.",
  not_yours: "Đề nghị này không phải của bạn.",
  not_pending: "Đề nghị này đã được trả lời rồi.",
  not_accepted: "Đề nghị chưa được chốt.",
  not_allowed: "Không làm được việc này.",
  banned: "Tài khoản đang bị khoá.",
  no_reason: "Bạn ghi lý do giúp bà con biết đường sửa nhé.",
};
