import { Ico } from "@/components/ico";
import Link from "next/link";
import { cropLabelOf } from "@/lib/feed";
import { createClient } from "@/lib/supabase/server";

/** Danh sách "Kinh nghiệm bà con" (câu hỏi đã giải quyết, lưu vào sổ tay). Lọc theo cây / sâu bệnh nếu có. */
export async function TipList({ crop, pest, limit = 6, title = "Kinh nghiệm bà con" }: { crop?: string; pest?: string; limit?: number; title?: string }) {
  const supabase = await createClient();
  let q = supabase
    .from("community_tips")
    .select("id, title, crop, crop_label, helped_count, answer_by:profiles!community_tips_answer_by_fkey(full_name, expert)")
    .eq("status", "ok")
    .order("helped_count", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(limit);
  if (crop) q = q.eq("crop", crop);
  if (pest) q = q.eq("pest_key", pest);
  const { data } = await q;
  const rows = (data ?? []) as unknown as {
    id: string;
    title: string;
    crop: string | null;
    crop_label: string | null;
    helped_count: number;
    answer_by: { full_name: string | null; expert: boolean } | null;
  }[];
  if (rows.length === 0) return null;
  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-xl font-bold">{title}</h2>
      <p className="text-stone-600">Cách làm bà con đã thử và giải quyết được, lưu từ Bảng tin xóm.</p>
      {rows.map((t) => (
        <Link key={t.id} href={`/so-tay/kinh-nghiem/${t.id}`} className="flex min-h-14 items-center gap-3 rounded-2xl bg-white px-4 py-3 border border-stone-200">
          <span className="text-3xl" aria-hidden><Ico e="🌟" /></span>
          <span className="min-w-0 flex-1">
            <b className="block text-lg leading-tight">{t.title}</b>
            <span className="text-stone-600">
              {[!crop ? cropLabelOf(t) : null, t.answer_by?.full_name ? `${t.answer_by.full_name}${t.answer_by.expert ? " (Nông dân giỏi)" : ""}` : null, t.helped_count ? `${t.helped_count} người thấy hữu ích` : null]
                .filter(Boolean)
                .join(", ")}
            </span>
          </span>
        </Link>
      ))}
    </section>
  );
}
