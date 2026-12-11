/** Trạng thái nhà nông: chọn nhanh bằng 1 chạm, tự ẩn sau 24 giờ. */
export const MOODS = [
  { value: "sau_ray", icon: "🐛", label: "Lo sâu rầy", tone: "lo" },
  { value: "gia_giam", icon: "📉", label: "Lo giá giảm", tone: "lo" },
  { value: "mua_bao", icon: "🌧️", label: "Lo mưa bão, ngập", tone: "lo" },
  { value: "thieu_nguoi", icon: "😓", label: "Thiếu người làm", tone: "lo" },
  { value: "rau_tot", icon: "😊", label: "Vui, rau màu tốt", tone: "vui" },
  { value: "gia_cao", icon: "🤑", label: "Giá cao, trúng mùa", tone: "vui" },
  { value: "karaoke", icon: "🎤", label: "Đang nhậu, hát karaoke", tone: "ranh" },
  { value: "buon_chuyen", icon: "☕", label: "Rảnh, ngồi buôn chuyện", tone: "ranh" },
  { value: "nghi_ngoi", icon: "😴", label: "Đang nghỉ ngơi", tone: "ranh" },
] as const;

/** Trạng thái tìm việc của người lao động: vài câu vui để chủ ruộng biết có gọi được không. */
export const WORKER_MOODS = [
  { value: "doi_meo", icon: "😋", label: "Đang đói meo râu, cần bơm ít máu", tone: "tim" },
  { value: "ranh_tay", icon: "🙌", label: "Đang rảnh tay đây, gọi liền", tone: "tim" },
  { value: "di_som", icon: "🌅", label: "Mai đi sớm được, 5 giờ có mặt", tone: "tim" },
  { value: "nhan_khoan", icon: "👥", label: "Có nhóm 4–5 người, nhận khoán", tone: "tim" },
  { value: "ban_ong_tu", icon: "🧑‍🌾", label: "Đang bận làm cho ông Tư rồi, gọi lại sau đi", tone: "ban" },
  { value: "an_dam", icon: "🍲", label: "Đi ăn đám giỗ, mai mới rảnh", tone: "ban" },
  { value: "trung_gio", icon: "🤒", label: "Trúng gió rồi, nghỉ vài bữa", tone: "ban" },
  { value: "cay_3_ngay", icon: "💤", label: "Cày 3 ngày liền, cho nghỉ 1 bữa", tone: "ban" },
] as const;

/** Người làm đang tìm việc (gọi được) hay đang bận. */
export const isLooking = (m: { tone: string } | null | undefined) => m?.tone === "tim";

export const moodsFor = (role: string | null | undefined) => (role === "worker" ? WORKER_MOODS : MOODS);

export type MoodValue = (typeof MOODS)[number]["value"] | (typeof WORKER_MOODS)[number]["value"];
export const MOOD_TTL_HOURS = 24;

export const findMood = (v: string | null | undefined) =>
  [...MOODS, ...WORKER_MOODS].find((m) => m.value === v);

/** Trạng thái còn hiệu lực (trong 24 giờ), hoặc null. */
export function activeMood(p: { mood?: string | null; mood_note?: string | null; mood_at?: string | null } | null | undefined, now = Date.now()) {
  const m = findMood(p?.mood);
  if (!m || !p?.mood_at) return null;
  if (now - new Date(p.mood_at).getTime() > MOOD_TTL_HOURS * 3600_000) return null;
  return { ...m, note: p.mood_note ?? null };
}
