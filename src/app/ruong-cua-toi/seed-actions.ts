"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { todayVN } from "@/lib/constants";
import { readSeed, uploadProduce } from "@/lib/seed-save";
import { createClient } from "@/lib/supabase/server";

export type SeedState = { error?: string; ok?: number } | null;
const isUuid = (s: string) => /^[0-9a-f-]{36}$/.test(s);

async function client() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) redirect("/dang-nhap");
  return { supabase, userId };
}

/** Lưu giống cho thửa và các tin đang bán của thửa, hoặc cho một tin bán (kèm thửa của tin nếu có). */
export async function saveSeed(_prev: SeedState, fd: FormData): Promise<SeedState> {
  const { supabase, userId } = await client();
  let plot = String(fd.get("plot") ?? "");
  const listing = String(fd.get("listing") ?? "");
  if (!isUuid(plot) && !isUuid(listing)) return { error: "Chưa lưu được. Bạn thử lại nhé." };
  const seed = await readSeed(supabase, userId, fd);
  if ("error" in seed) return seed;
  if (isUuid(listing)) {
    const { data, error } = await supabase.from("produce_listings").update(seed).eq("id", listing).eq("owner_id", userId).select("plot_id").maybeSingle();
    if (error || !data) return { error: "Chưa lưu được. Bạn thử lại nhé." };
    plot = (data.plot_id as string | null) ?? "";
  }
  if (isUuid(plot)) {
    const { data, error } = await supabase.from("plots").update(seed).eq("id", plot).eq("owner_id", userId).select("id");
    if (error || !data?.length) return { error: "Chưa lưu được. Bạn thử lại nhé." };
    await supabase.from("produce_listings").update(seed).eq("plot_id", plot).eq("owner_id", userId).eq("status", "open");
  }
  refresh();
  return { ok: Date.now() };
}

const MAX_GROWTH = 40;
/** Thêm hình ruộng: chụp ngày nào, ghi chú ngắn. */
export async function addPlotPhoto(_prev: SeedState, fd: FormData): Promise<SeedState> {
  const { supabase, userId } = await client();
  const plot = String(fd.get("plot") ?? "");
  const day = String(fd.get("taken_on") ?? "");
  if (!isUuid(plot)) return { error: "Chưa lưu được. Bạn thử lại nhé." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || day > todayVN()) return { error: "Bạn chọn ngày chụp nhé." };
  const { count } = await supabase.from("plot_photos").select("id", { count: "exact", head: true }).eq("plot_id", plot);
  if ((count ?? 0) >= MAX_GROWTH) return { error: `Mỗi thửa giữ ${MAX_GROWTH} hình thôi. Bạn xoá bớt hình cũ nhé.` };
  const paths = await uploadProduce(supabase, userId, fd.getAll("photos"));
  if (!paths.length) return { error: "Bạn thêm hình giúp mình nhé." };
  const note = String(fd.get("note") ?? "").trim().slice(0, 80) || null;
  const { error } = await supabase.from("plot_photos").insert(paths.map((path) => ({ plot_id: plot, owner_id: userId, path, note, taken_on: day, public: fd.get("public") === "on" })));
  if (error) {
    await supabase.storage.from("produce").remove(paths);
    return { error: "Chưa lưu được. Bạn thử lại nhé." };
  }
  refresh();
  return { ok: Date.now() };
}

export async function togglePlotPhoto(fd: FormData) {
  const { supabase, userId } = await client();
  const id = String(fd.get("id") ?? "");
  if (isUuid(id)) await supabase.from("plot_photos").update({ public: fd.get("on") === "1" }).eq("id", id).eq("owner_id", userId);
  refresh();
}

export async function deletePlotPhoto(fd: FormData) {
  const { supabase, userId } = await client();
  const id = String(fd.get("id") ?? "");
  if (!isUuid(id)) return;
  const { data } = await supabase.from("plot_photos").delete().eq("id", id).eq("owner_id", userId).select("path").maybeSingle();
  if (data) await supabase.storage.from("produce").remove([data.path as string]);
  refresh();
}
