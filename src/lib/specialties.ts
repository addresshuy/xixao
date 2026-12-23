/** Sở trường gợi ý cho người lao động: chạm chọn, hoặc tự gõ thêm. */
export const SPECIALTY_PRESETS = [
  { icon: "🌳", label: "Kinh nghiệm làm vườn" },
  { icon: "🥬", label: "Lặt rau nhanh" },
  { icon: "🚜", label: "Chạy máy cày kỹ" },
  { icon: "🌾", label: "Cắt lúa lẹ" },
  { icon: "💧", label: "Phun thuốc đều tay" },
  { icon: "🥭", label: "Leo cây hái trái" },
  { icon: "🎀", label: "Bó rau đẹp" },
  { icon: "🌱", label: "Sạ lúa đều" },
  { icon: "🛵", label: "Có xe máy chở hàng" },
  { icon: "🍚", label: "Nấu cơm cho thợ" },
] as const;

export const MAX_SPECIALTIES = 12;
export const MAX_SPECIALTY_LEN = 40;

export const specialtyIcon = (label: string) => SPECIALTY_PRESETS.find((s) => s.label === label)?.icon ?? "⭐";

/** Gộp sở trường chọn sẵn + gõ thêm (cách nhau dấu phẩy), bỏ trùng, giới hạn độ dài. */
export function readSpecialties(picked: string[], extra: string | null | undefined): string[] {
  const out: string[] = [];
  for (const raw of [...picked, ...(extra ?? "").split(/[,;\n]/)]) {
    const s = raw.trim().replace(/\s+/g, " ").slice(0, MAX_SPECIALTY_LEN);
    if (s && !out.some((x) => x.toLowerCase() === s.toLowerCase())) out.push(s);
  }
  return out.slice(0, MAX_SPECIALTIES);
}

/** "4,7 sao (12)" hoặc null khi chưa có ai chấm. */
export function formatRating(avg: number | string | null | undefined, count: number | null | undefined) {
  if (!count || avg == null) return null;
  return `${String(Number(Number(avg).toFixed(1))).replace(".", ",")} sao (${count})`;
}

/** Nhãn kinh nghiệm: "Mới vào nghề", "3 năm kinh nghiệm", "20+ năm"... */
export function experienceLabel(years: number | null | undefined) {
  if (years == null) return null;
  if (years === 0) return "Mới vào nghề";
  return `${years} năm kinh nghiệm`;
}

/** "Đi đúng hẹn 9/10 lần" từ số lần làm xong và số lần được chọn mà không tới. */
export function reliabilityLabel(kept: number | null | undefined, noShow: number | null | undefined) {
  const k = kept ?? 0, n = noShow ?? 0;
  if (k + n === 0) return null;
  return { text: `Đi đúng hẹn ${k}/${k + n} lần`, good: n === 0 || k / (k + n) >= 0.8 };
}
