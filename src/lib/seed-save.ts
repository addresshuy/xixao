import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { parseQtyInput } from "./market";
import { seedTimes, type Seed } from "./seed";

/** Tải ảnh (đã thu nhỏ trên máy) vào thư mục của mình trong bucket 'produce'. */
export async function uploadProduce(supabase: SupabaseClient, userId: string, files: FormDataEntryValue[], max = 3) {
  const out: string[] = [];
  for (const f of files.filter((x): x is File => typeof x === "object" && x !== null && "size" in x && x.size > 0).slice(0, max)) {
    if (f.size > 1024 * 1024 || !["image/jpeg", "image/webp", "image/png"].includes(f.type)) continue;
    const path = `${userId}/${crypto.randomUUID()}.jpg`;
    const { error } = await supabase.storage.from("produce").upload(path, f, { contentType: f.type, upsert: false });
    if (!error) out.push(path);
  }
  return out;
}

/** Đọc phần Giống trong form. `kept`: ảnh cũ giữ lại, chỉ nhận ảnh nằm trong thư mục của mình. */
export async function readSeed(supabase: SupabaseClient, userId: string, fd: FormData): Promise<Seed | { error: string }> {
  const kg = parseQtyInput(String(fd.get("seed_kg") ?? ""));
  if (kg === "invalid" || (kg != null && kg > 100_000)) return { error: "Số ký giống chưa đúng. Ví dụ gõ 300." };
  const kept = fd.getAll("seed_kept").map(String).filter((p) => p.startsWith(`${userId}/`) && /^[\w/.-]{1,200}$/.test(p)).slice(0, 3);
  const added = await uploadProduce(supabase, userId, fd.getAll("seed_photos"), 3 - kept.length);
  return {
    seed_from: String(fd.get("seed_from") ?? "").trim().slice(0, 120) || null,
    seed_times: seedTimes(Number(fd.get("seed_times")))?.value ?? null,
    seed_kg: kg,
    seed_photos: [...kept, ...added],
  };
}
