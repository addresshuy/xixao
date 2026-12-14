"use server";

import { refresh } from "next/cache";
import { todayVN } from "@/lib/constants";
import { findKind } from "@/lib/ledger";
import { parseMoneyInput } from "@/lib/money";
import { getCurrentProfile } from "@/lib/supabase/server";

export type EntryFormState = { ok?: number; error?: string } | null;

const isDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s);

/** Ghi 1 khoản thu hoặc chi vào sổ thu chi của mình. */
export async function addEntry(_prev: EntryFormState, formData: FormData): Promise<EntryFormState> {
  const { supabase, userId, profile } = await getCurrentProfile();
  if (!userId || !profile || profile.role === "farmer") return { error: "Bạn đăng nhập lại giúp mình nhé." };
  const dir = String(formData.get("dir") ?? "");
  const kind = findKind(profile.role, dir, String(formData.get("kind") ?? ""));
  if (!kind) return { error: "Bạn chọn loại khoản giúp mình nhé." };
  const amount = parseMoneyInput(String(formData.get("amount") ?? ""));
  if (amount == null || amount === "invalid" || amount <= 0) return { error: "Số tiền chưa đúng. Ví dụ: 500 (là 500 ngàn) hoặc 1,5tr." };
  const date = String(formData.get("spent_on") ?? "");
  const today = todayVN();
  const { error } = await supabase.from("money_entries").insert({
    owner_id: userId,
    dir,
    kind: kind.value,
    amount,
    note: String(formData.get("note") ?? "").trim().slice(0, 120) || null,
    spent_on: isDate(date) && date <= today ? date : today,
  });
  if (error) return { error: "Chưa lưu được. Bạn thử lại nhé." };
  refresh();
  return { ok: Date.now() };
}

export async function deleteEntry(formData: FormData) {
  const { supabase, userId } = await getCurrentProfile();
  if (!userId) return;
  await supabase.from("money_entries").delete().eq("id", String(formData.get("id") ?? "")).eq("owner_id", userId);
  refresh();
}
