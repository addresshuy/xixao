"use server";

import { refresh } from "next/cache";
import { hasSlot, readSlot, shiftOf, type Slot } from "@/lib/gio";
import { saveSlotRow } from "@/lib/gio-luu";
import { createClient } from "@/lib/supabase/server";

const REF = /^(job|own_job|trip|own_trip):([0-9a-f-]{36})$/;

async function client() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  return { supabase, userId: data?.claims?.sub ?? null };
}

/** Ghi giờ bắt đầu, làm chừng bao lâu cho một việc hay một chuyến. */
export async function saveSlot(fd: FormData): Promise<boolean> {
  const m = REF.exec(String(fd.get("ref") ?? ""));
  const { supabase, userId } = await client();
  if (!m || !userId) return false;
  const slot = readSlot(fd);
  const ok = hasSlot(slot) ? await saveSlotRow(supabase, userId, m[1], m[2], slot) : !(await supabase.from("work_times").delete().eq("user_id", userId).eq("kind", m[1]).eq("ref", m[2])).error;
  if (ok) refresh();
  return ok;
}

/** Đang làm hôm nay: việc kéo dài thêm một tiếng, hoặc vừa xong. */
export async function adjustSlot(ref: string, change: "them" | "xong"): Promise<boolean> {
  const m = REF.exec(ref);
  const { supabase, userId } = await client();
  if (!m || !userId) return false;
  const { data } = await supabase.from("work_times").select("start_min, dur_min").eq("user_id", userId).eq("kind", m[1]).eq("ref", m[2]).maybeSingle();
  if (data?.start_min == null || data.dur_min == null) return false;
  const [h, min] = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "Asia/Ho_Chi_Minh" }).format(new Date()).split(":").map(Number);
  const dur = change === "them" ? data.dur_min + 60 : h * 60 + min - data.start_min;
  const slot: Slot = { start: data.start_min, shift: shiftOf(data.start_min), dur: Math.min(1440, Math.max(15, dur)) };
  const ok = await saveSlotRow(supabase, userId, m[1], m[2], slot);
  if (ok) refresh();
  return ok;
}
