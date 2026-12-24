"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { addDays, todayVN } from "@/lib/constants";
import { hasSlot, readSlot } from "@/lib/gio";
import { saveSlotRow } from "@/lib/gio-luu";
import { parseMoneyInput } from "@/lib/money";
import { createClient } from "@/lib/supabase/server";

export type OwnState = { error?: string } | null;

const isUuid = (s: string) => /^[0-9a-f-]{36}$/.test(s);
const text = (v: FormDataEntryValue | null, max: number) => (typeof v === "string" ? v.trim().replace(/\s+/g, " ").slice(0, max) || null : null);

async function client() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) redirect("/dang-nhap");
  return { supabase, userId };
}

/** Ghi một việc hẹn ngoài app (người quen gọi, gặp ngoài chợ). */
export async function addOwnJob(_prev: OwnState, formData: FormData): Promise<OwnState> {
  const { supabase, userId } = await client();
  const today = todayVN();
  const date = String(formData.get("work_date") ?? "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date < addDays(today, -60) || date > addDays(today, 365)) return { error: "Ngày làm chưa đúng, bạn chọn lại nhé." };
  const title = text(formData.get("title"), 80);
  if (!title || title.length < 2) return { error: "Bạn ghi làm việc gì nhé. Ví dụ: Gặt lúa." };
  const rawPhone = String(formData.get("phone") ?? "").replace(/[\s.-]/g, "").replace(/^\+?84/, "0");
  if (rawPhone && !/^0\d{9}$/.test(rawPhone)) return { error: "Số điện thoại cần đủ 10 số, bắt đầu bằng 0." };
  const amount = parseMoneyInput(String(formData.get("amount") ?? ""));
  if (amount === "invalid" || (amount != null && (amount <= 0 || amount > 1e9))) return { error: "Tiền công chưa đúng. Gõ 300 là 300 ngàn." };
  const { data: row, error } = await supabase
    .from("own_jobs")
    .insert({ owner_id: userId, work_date: date, title, who: text(formData.get("who"), 60), phone: rawPhone || null, place: text(formData.get("place"), 120), amount })
    .select("id")
    .single();
  if (error) return { error: "Chưa lưu được. Bạn thử lại nhé." };
  const slot = readSlot(formData);
  if (hasSlot(slot)) await saveSlotRow(supabase, userId, "own_job", row.id, slot);
  refresh();
  redirect(date < today ? "/lich-lam/da-lam" : `/lich-lam?ngay=${date}`);
}

export async function deleteOwnJob(formData: FormData) {
  const { supabase, userId } = await client();
  const id = String(formData.get("id") ?? "");
  if (isUuid(id)) {
    await supabase.from("own_jobs").delete().eq("id", id).eq("owner_id", userId);
    await supabase.from("work_times").delete().eq("user_id", userId).eq("kind", "own_job").eq("ref", id);
  }
  refresh();
}

/** Đánh dấu đã trả / chưa trả tiền công. */
export async function markPaid(formData: FormData) {
  const { supabase, userId } = await client();
  const id = String(formData.get("id") ?? "");
  const paid = formData.get("paid") === "1";
  if (!isUuid(id)) return;
  if (formData.get("kind") === "own") await supabase.from("own_jobs").update({ paid_at: paid ? new Date().toISOString() : null }).eq("id", id).eq("owner_id", userId);
  else await supabase.rpc("mark_job_paid", { p_job: id, p_paid: paid });
  refresh();
}
