/** Tìm xe chở hàng: app chỉ nối người bán với người có xe. Giá do hai bên tự thỏa, app không thu tiền cước. */

export const HAUL_VEHICLES = [
  { value: "xe_tai", icon: "🚚", label: "Xe tải nhỏ" },
  { value: "xe_tai_lon", icon: "🚛", label: "Xe tải lớn" },
  { value: "xe_ba_gac", icon: "🚚", label: "Ba gác máy" },
  { value: "ghe", icon: "🛶", label: "Ghe, xuồng" },
  { value: "xe_may", icon: "🛵", label: "Xe máy" },
] as const;

export const haulVehicle = (v: string | null | undefined) => HAUL_VEHICLES.find((x) => x.value === v) ?? null;

export const TRIP_TIMES = ["Sáng sớm", "Buổi sáng", "Buổi trưa", "Buổi chiều", "Chiều tối"] as const;

export type HaulTrip = {
  id: string;
  owner_id: string;
  listing_id: string | null;
  goods: string;
  quantity_kg: number | null;
  from_place: string;
  to_place: string;
  trip_date: string;
  trip_time: string | null;
  need_helper: boolean;
  need_cover: boolean;
  price_offer: number | null;
  note: string | null;
  commune: string | null;
  district: string | null;
  lat: number | null;
  lng: number | null;
  status: "open" | "booked" | "done" | "cancelled" | "hidden";
  pay_later: boolean;
  driver_id: string | null;
  agreed_price: number | null;
  created_at: string;
};

export const TRIP_COLUMNS =
  "id, owner_id, listing_id, goods, quantity_kg, from_place, to_place, trip_date, trip_time, need_helper, need_cover, price_offer, note, commune, district, lat, lng, status, driver_id, agreed_price, pay_later, created_at";

export type HaulBid = { id: string; trip_id: string; driver_id: string; price: number | null; note: string | null; status: string; created_at: string; claimed_at: string | null; trip_date: string | null; trip_time: string | null; pay_later: boolean };
export const BID_COLUMNS = "id, trip_id, driver_id, price, note, status, created_at, claimed_at, trip_date, trip_time, pay_later";

/** Cột hồ sơ người có xe (để hiện thẻ xe). */
export const HAULER_COLUMNS =
  "id, full_name, phone, commune, district, lat, lng, rating_avg, rating_count, haul_on, haul_vehicle, haul_capacity_kg, haul_radius_km, haul_helper, haul_cover, haul_permit, haul_trip_count";

export type Hauler = {
  id: string;
  full_name: string | null;
  phone: string | null;
  commune: string | null;
  district: string | null;
  lat: number | null;
  lng: number | null;
  rating_avg: number | null;
  rating_count: number | null;
  haul_on: boolean;
  haul_vehicle: string | null;
  haul_capacity_kg: number | null;
  haul_radius_km: number;
  haul_helper: boolean;
  haul_cover: boolean;
  haul_permit: boolean;
  haul_trip_count: number;
};

export const TRIP_STATUS: Record<string, { label: string; cls: string }> = {
  open: { label: "Đang tìm xe", cls: "bg-amber-100 text-amber-900" },
  booked: { label: "Đã có xe", cls: "bg-green-100 text-green-900" },
  done: { label: "Đã chở xong", cls: "bg-mint text-brand-dark" },
  cancelled: { label: "Đã huỷ", cls: "bg-stone-100 text-stone-700" },
  hidden: { label: "Đã ẩn", cls: "bg-stone-100 text-stone-700" },
};

export const HAUL_ERRORS: Record<string, string> = {
  not_allowed: "Bạn cần có tên trong hồ sơ trước khi đăng.",
  bad: "Thông tin chuyến chưa đúng. Bạn xem lại hàng, chỗ lấy, chỗ giao nhé.",
  bad_date: "Ngày chở phải từ hôm nay tới 60 ngày nữa.",
  too_many: "Bạn đã đăng 10 chuyến trong 24 giờ. Để mai đăng tiếp nhé.",
  not_hauler: "Bạn bật “Tôi nhận chở hàng thuê” trong Xe của tôi trước nhé.",
  not_open: "Chuyến này đã có xe hoặc đã huỷ.",
  own: "Đây là chuyến của bạn.",
  banned: "Tài khoản đang bị khoá.",
  not_yours: "Không làm được việc này.",
  not_pending: "Lời nhận này không còn chờ nữa.",
  not_booked: "Chuyến chưa chọn xe.",
  no_call: "Bạn bấm Gọi hoặc Zalo cho chủ hàng trước, rồi mới ghi giá.",
};

/** "1,2 tấn" / "600 ký". */
export function formatLoad(kg: number | null | undefined) {
  if (kg == null) return null;
  const n = Number(kg);
  return n >= 1000 ? `${(n / 1000).toLocaleString("vi-VN", { maximumFractionDigits: 1 })} tấn` : `${n.toLocaleString("vi-VN")} ký`;
}

/** Dòng mô tả xe: "Xe tải nhỏ · chở 1,5 tấn · có phụ bốc". */
export function vehicleLine(h: Pick<Hauler, "haul_vehicle" | "haul_capacity_kg" | "haul_helper" | "haul_cover">) {
  const v = haulVehicle(h.haul_vehicle);
  return [
    v ? `${v.icon} ${v.label}` : "🚚 Xe",
    h.haul_capacity_kg ? `chở ${formatLoad(h.haul_capacity_kg)}` : null,
    h.haul_helper ? "có phụ bốc" : null,
    h.haul_cover ? "có bạt che" : null,
  ]
    .filter(Boolean)
    .join(", ");
}

/** "Chở lúa, 1,2 tấn" */
export const tripTitle = (t: { goods: string; quantity_kg?: number | null }) => `Chở ${t.goods.charAt(0).toLowerCase()}${t.goods.slice(1)}${t.quantity_kg != null ? `, ${formatLoad(t.quantity_kg)}` : ""}`;
