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

export type MoodValue = (typeof MOODS)[number]["value"];
export const MOOD_TTL_HOURS = 24;

export const findMood = (v: string | null | undefined) => MOODS.find((m) => m.value === v);

/** Trạng thái còn hiệu lực (trong 24 giờ), hoặc null. */
export function activeMood(p: { mood?: string | null; mood_note?: string | null; mood_at?: string | null } | null | undefined, now = Date.now()) {
  const m = findMood(p?.mood);
  if (!m || !p?.mood_at) return null;
  if (now - new Date(p.mood_at).getTime() > MOOD_TTL_HOURS * 3600_000) return null;
  return { ...m, note: p.mood_note ?? null };
}
