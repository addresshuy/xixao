"use server";

import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { moodsFor } from "@/lib/moods";

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  refresh();
  redirect("/");
}

/** Đặt / xoá trạng thái nhà nông (hiện trong 24 giờ). */
export async function setMood(formData: FormData) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) redirect("/dang-nhap");
  const mood = String(formData.get("mood") ?? "");
  const note = String(formData.get("note") ?? "").trim().slice(0, 80) || null;
  if (mood === "") {
    await supabase.from("profiles").update({ mood: null, mood_note: null, mood_at: null }).eq("id", userId);
  } else {
    const { data: me } = await supabase.from("profiles").select("role").eq("id", userId).single();
    if (!moodsFor(me?.role).some((m) => m.value === mood)) return;
    await supabase.from("profiles").update({ mood, mood_note: note, mood_at: new Date().toISOString() }).eq("id", userId);
  }
  refresh();
}
