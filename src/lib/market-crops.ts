/** Chợ theo nông sản: gom tin bán / tin cần mua / giá theo 1 khoá chung với bảng giá (prices.ts). */
import { findCrop } from "./crops";
import { customPriceKey, findPriceCropByName, priceCrop, type PriceCrop } from "./prices";

/** Bán kính chọn được ở chợ; null = mọi nơi. */
export const MARKET_KM = [10, 30, 50] as const;

/**
 * Khoá nông sản của 1 tin: loại trong lịch mùa vụ giữ nguyên khoá;
 * "Loại khác" gõ tên thì tìm trong danh sách giá (Sầu riêng → sau_rieng), không có thì "x:Tên".
 */
export function marketKey(crop: string, label: string | null | undefined): string {
  if (crop !== "khac") return crop;
  const name = (label ?? "").trim();
  return findPriceCropByName(name)?.value ?? customPriceKey(name) ?? "x:Khác";
}

/** Loại nông sản theo khoá, kèm hình. */
export function marketCropInfo(key: string): PriceCrop {
  return priceCrop(key) ?? { value: key, icon: "🧺", label: key.replace(/^x:/, ""), custom: true };
}

/**
 * Điều kiện lọc tin theo khoá: loại có lịch mùa vụ thì so cột crop,
 * còn lại là "Loại khác" và so tên (crop_label).
 */
export function cropFilter(key: string): { crop: string; label: string | null } {
  if (findCrop(key)) return { crop: key, label: null };
  return { crop: "khac", label: marketCropInfo(key).label };
}

/** Đường dẫn trang 1 nông sản trên chợ. */
export const marketCropHref = (key: string, q?: Record<string, string | number | null | undefined>) => {
  const qs = Object.entries(q ?? {})
    .filter(([, v]) => v != null && v !== "")
    .map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`)
    .join("&");
  return `/cho/loai/${encodeURIComponent(key)}${qs ? `?${qs}` : ""}`;
};

/** Bán kính từ đường dẫn: "10" | "30" | "50" | "moi-noi"; mặc định theo người xem. */
export function readKm(raw: string | undefined, fallback: number): number | null {
  if (raw === "moi-noi") return null;
  const n = Number(raw);
  return (MARKET_KM as readonly number[]).includes(n) ? n : fallback;
}

/** Nơi mua ở thành phố lấy hàng xa: theo đúng số cây số họ ghi trong hồ sơ (10 tới 300). */
export const buyerKm = (radius: number | null | undefined) => Math.min(300, Math.max(10, radius ?? 30));

export type Harvest = {
  id: string;
  owner_id: string;
  owner_name: string | null;
  expert: boolean;
  phone: string | null;
  commune: string | null;
  harvest_date: string;
  expected_kg: number | null;
  area: number | null;
  area_unit: "cong" | "ha" | "m2";
  variety: string | null;
  km: number | null;
};

export const HARVEST_ERRORS: Record<string, string> = {
  not_buyer: "Chỉ tài khoản Chợ, bách hoá mới hỏi giữ hàng được.",
  banned: "Tài khoản đang bị khoá.",
  not_open: "Vườn này không còn cho xem ngày thu nữa.",
  already: "Bạn đã hỏi vườn này rồi, chủ vườn sẽ gọi lại.",
};
