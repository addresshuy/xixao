import { OTHER_CROP } from "@/lib/crops";
import type { createClient } from "@/lib/supabase/server";

/** Bài sổ tay bà con để so câu hỏi (cùng loại cây trước, tối đa 300 bài). */
export async function loadTips(supabase: Awaited<ReturnType<typeof createClient>>, crop: string | null) {
  let q = supabase
    .from("community_tips")
    .select("id, title, question, answer, crop, crop_label, pest_key, helped_count")
    .eq("status", "ok")
    .order("helped_count", { ascending: false })
    .limit(300);
  if (crop && crop !== OTHER_CROP) q = q.eq("crop", crop);
  const { data } = await q;
  return data ?? [];
}
