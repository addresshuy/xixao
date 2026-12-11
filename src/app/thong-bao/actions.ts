"use server";

import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { createClient } from "@/lib/supabase/server";

async function me() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) redirect("/dang-nhap");
  return { supabase, userId };
}

type Sub = { endpoint?: string; keys?: { p256dh?: string; auth?: string } };

/** Lưu đăng ký thông báo đẩy của điện thoại này. */
export async function saveSubscription(sub: Sub) {
  const { supabase, userId } = await me();
  const endpoint = String(sub?.endpoint ?? "");
  const p256dh = String(sub?.keys?.p256dh ?? "");
  const auth = String(sub?.keys?.auth ?? "");
  if (!endpoint.startsWith("https://") || !p256dh || !auth || endpoint.length > 1000) return { ok: false };
  // Điện thoại đổi chủ (đăng nhập tài khoản khác): xoá đăng ký cũ của mình nếu trùng endpoint rồi ghi lại
  await supabase.from("push_subscriptions").delete().eq("endpoint", endpoint);
  const { error } = await supabase.from("push_subscriptions").insert({ user_id: userId, endpoint, p256dh, auth });
  return { ok: !error };
}

export async function removeSubscription(endpoint: string) {
  const { supabase } = await me();
  await supabase.from("push_subscriptions").delete().eq("endpoint", String(endpoint));
  return { ok: true };
}

export async function markAllRead() {
  const { supabase, userId } = await me();
  await supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("user_id", userId).is("read_at", null);
  refresh();
}

/** Người làm: có báo việc mới không, trong bán kính bao nhiêu km. */
export async function saveNotifySettings(formData: FormData) {
  const { supabase, userId } = await me();
  const on = formData.get("notify_new_jobs") === "on";
  const km = Math.min(50, Math.max(1, Number.parseInt(String(formData.get("notify_radius_km") ?? "10"), 10) || 10));
  await supabase.from("profiles").update({ notify_new_jobs: on, notify_radius_km: km }).eq("id", userId);
  refresh();
}
