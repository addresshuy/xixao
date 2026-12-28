/** Đánh giá sau khi mua bán xong: số sao, vài điều chọn sẵn, một câu ngắn (migration 0037). */
import type { SupabaseClient } from "@supabase/supabase-js";

/** `about`: điều này nói về bên mua hay bên bán. */
export const RATE_TAGS = [
  { value: "dung_gia", about: "mua", good: true, label: "Đúng giá đã chốt" },
  { value: "tra_tien_dung_hen", about: "mua", good: true, label: "Trả tiền đúng hẹn" },
  { value: "can_dung", about: "mua", good: true, label: "Cân đúng" },
  { value: "toi_dung_hen", about: "mua", good: true, label: "Tới đúng hẹn" },
  { value: "ep_gia", about: "mua", good: false, label: "Tới nơi mới ép giá" },
  { value: "tra_cham", about: "mua", good: false, label: "Trả tiền chậm" },
  { value: "hang_dung_loi", about: "ban", good: true, label: "Hàng đúng như lời" },
  { value: "du_ky", about: "ban", good: true, label: "Đủ số ký" },
  { value: "giao_dung_hen", about: "ban", good: true, label: "Đúng ngày hẹn" },
  { value: "ghi_chep_ro", about: "ban", good: true, label: "Ghi phân, thuốc rõ" },
  { value: "hang_khac_loi", about: "ban", good: false, label: "Hàng khác lời chào" },
  { value: "thieu_ky", about: "ban", good: false, label: "Thiếu số ký" },
] as const;
export type RateAbout = (typeof RATE_TAGS)[number]["about"];
export const rateTags = (about: RateAbout) => RATE_TAGS.filter((t) => t.about === about);

type Row = { stars: number; comment: string | null; tags: string[]; created_at: string; from: { full_name: string | null } | null };
export type Reviews = { n: number; avg: number | null; tags: { label: string; good: boolean; n: number }[]; notes: { stars: number; comment: string; name: string; on: string }[] };

/** Đánh giá của một người khi mua (hoặc khi bán) nông sản. Không tính sao do làm thuê, chở hàng. */
export async function loadReviews(supabase: SupabaseClient, id: string, about: RateAbout): Promise<Reviews> {
  const { data } = await supabase
    .from("ratings")
    .select(`stars, comment, tags, created_at, from:profiles!ratings_from_id_fkey(full_name)`)
    .eq("to_id", id)
    .not("offer_id", "is", null)
    .order("created_at", { ascending: false })
    .limit(300);
  const rows = (data ?? []) as unknown as Row[];
  return {
    n: rows.length,
    avg: rows.length ? rows.reduce((s, r) => s + r.stars, 0) / rows.length : null,
    tags: rateTags(about)
      .map((t) => ({ label: t.label, good: t.good, n: rows.filter((r) => r.tags.includes(t.value)).length }))
      .filter((t) => t.n > 0)
      .sort((a, b) => Number(b.good) - Number(a.good) || b.n - a.n),
    notes: rows.filter((r) => r.comment).slice(0, 5).map((r) => ({ stars: r.stars, comment: r.comment!, name: r.from?.full_name ?? "Bà con", on: r.created_at })),
  };
}
export const starsText = (avg: number) => String(Number(avg.toFixed(1))).replace(".", ",");
