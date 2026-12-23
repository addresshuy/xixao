/**
 * Báo nhanh chuyện chung (migration 0023): bà con báo nước mặn, mực nước, sâu bệnh, mưa đá, mất trộm, giá rớt, dịch vật nuôi.
 * Tin mới hiện cho bà con trong 5 km; đủ 3 nhà xác nhận thì thành "Đã xác nhận" và báo cho cả vùng 10 km.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { isNear } from "./outbreaks";

export const ALERT_NEAR_KM = 5;
export const ALERT_WIDE_KM = 10;
export const ALERT_CONFIRMS = 3;
export const ALERT_HOURS = 72;
/** Mực nước đổi theo con nước nên tin chỉ còn một ngày. */
export const WATER_HOURS = 24;

export const ALERT_KINDS = [
  { value: "man", icon: "🌊", label: "Nước mặn", tone: "bg-sky-100 text-sky-900" },
  { value: "nuoc", icon: "↕", label: "Nước lên, nước xuống", tone: "bg-sky-100 text-sky-900" },
  { value: "sau", icon: "🐛", label: "Sâu bệnh nhiều", tone: "bg-red-100 text-red-900" },
  { value: "thoi_tiet", icon: "⛈️", label: "Mưa đá, gió lốc", tone: "bg-indigo-100 text-indigo-900" },
  { value: "trom", icon: "🚨", label: "Mất trộm, người lạ", tone: "bg-amber-100 text-amber-900" },
  { value: "gia", icon: "📉", label: "Giá rớt, bị ép giá", tone: "bg-orange-100 text-orange-900" },
  { value: "vat_nuoi", icon: "🐄", label: "Dịch trên vật nuôi", tone: "bg-emerald-100 text-emerald-900" },
] as const;
export type AlertKind = (typeof ALERT_KINDS)[number]["value"];
export const alertKind = (v: string) => ALERT_KINDS.find((k) => k.value === v) ?? null;

export type Alert = {
  id: string;
  author_id: string;
  kind: AlertKind;
  /** Mực nước: lên hay xuống (chỉ có ở loại "nuoc"). */
  trend: "len" | "xuong" | null;
  body: string | null;
  photo: string | null;
  measure: number | null;
  crop: string | null;
  pest_key: string | null;
  price: number | null;
  lat: number | null;
  lng: number | null;
  commune: string | null;
  district: string | null;
  hamlet_id: string | null;
  status: "pending" | "confirmed" | "hidden";
  yes_count: number;
  no_count: number;
  expires_at: string;
  confirmed_at: string | null;
  created_at: string;
};
export const ALERT_COLUMNS =
  "id, author_id, kind, trend, body, photo, measure, crop, pest_key, price, lat, lng, commune, district, hamlet_id, status, yes_count, no_count, expires_at, confirmed_at, created_at";

/** "Nước đang lên" / "Nước đang xuống", loại khác thì tên loại. */
export const alertTitle = (a: Pick<Alert, "kind" | "trend">) => (a.trend === "len" ? "Nước đang lên" : a.trend === "xuong" ? "Nước đang xuống" : (alertKind(a.kind)?.label ?? "Báo nhanh"));

/** Nhiều nhà báo "không thấy" hơn số xác nhận: hiện mờ, ghi rõ để bà con cân nhắc. */
export const isDoubtful = (a: Pick<Alert, "yes_count" | "no_count">) => a.no_count >= 2 && a.no_count >= a.yes_count;

/** "0,8 phần ngàn" */
export const fmtMeasure = (n: number) => `${String(Number(n)).replace(".", ",")} phần ngàn`;

/** Ngưỡng màu độ mặn cho lúa (con số tạm, cần cán bộ khuyến nông duyệt). */
export function salinityTone(n: number) {
  if (n > 2) return { bar: "bg-red-600", text: "text-red-800", label: "Đừng lấy nước tưới lúa" };
  if (n >= 1) return { bar: "bg-amber-500", text: "text-amber-800", label: "Coi chừng" };
  return { bar: "bg-green-600", text: "text-green-800", label: "Tạm ổn" };
}

type Where = { lat: number | null; lng: number | null; district: string | null; commune: string | null };

/** Tin còn hạn quanh `at`: tin chờ xác nhận trong 5 km, tin đã xác nhận trong 10 km. Đã xác nhận lên trước. */
export async function loadAlerts(supabase: SupabaseClient, at: Where, opts: { kind?: string; limit?: number } = {}) {
  let q = supabase
    .from("alerts")
    .select(ALERT_COLUMNS)
    .neq("status", "hidden")
    .gt("expires_at", new Date().toISOString())
    .order("created_at", { ascending: false })
    .limit(300);
  if (opts.kind) q = q.eq("kind", opts.kind);
  const { data } = await q;
  // isNear không GPS thì so cùng huyện / xã
  const list = ((data ?? []) as Alert[]).filter((a) =>
    isNear(at, a, a.status === "confirmed" ? ALERT_WIDE_KM : ALERT_NEAR_KM),
  );
  return list
    .sort((a, b) => Number(b.status === "confirmed") - Number(a.status === "confirmed") || b.created_at.localeCompare(a.created_at))
    .slice(0, opts.limit ?? 50);
}

export const ALERT_ERRORS: Record<string, string> = {
  not_allowed: "Bạn làm hồ sơ (có tên) trước rồi mới báo được nhé.",
  no_place: "Bạn cập nhật vị trí hoặc xã trong hồ sơ để bà con gần đó thấy tin nhé.",
  too_many: "Hôm nay bạn đã báo 5 tin rồi, mai báo tiếp nhé.",
  bad: "Thông tin chưa đúng, bạn xem lại nhé.",
  own: "Đây là tin bạn báo.",
  far: "Chỉ bà con trong 5 cây số mới xác nhận được tin này.",
  gone: "Tin này đã hết hạn.",
};
