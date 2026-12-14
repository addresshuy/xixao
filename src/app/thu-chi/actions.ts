"use server";

import { refresh } from "next/cache";
import { todayVN } from "@/lib/constants";
import { findKind, kindsForItem, MACHINE_JOB_KIND } from "@/lib/ledger";
import { parseMoneyInput } from "@/lib/money";
import { getCurrentProfile } from "@/lib/supabase/server";

export type EntryFormState = { ok?: number; error?: string } | null;

const isDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s);

/** Ghi 1 khoản thu hoặc chi vào sổ thu chi của mình. */
export async function addEntry(_prev: EntryFormState, formData: FormData): Promise<EntryFormState> {
  const { supabase, userId, profile } = await getCurrentProfile();
  if (!userId || !profile || profile.role === "farmer") return { error: "Bạn đăng nhập lại giúp mình nhé." };
  const dir = String(formData.get("dir") ?? "");
  const kindValue = String(formData.get("kind") ?? "");
  const ref = String(formData.get("ref") ?? "") || null;
  const kind = ref
    ? (dir === "thu" ? kindsForItem(profile.role).thu : kindsForItem(profile.role).chi).find((k) => k.value === kindValue) ?? null
    : findKind(profile.role, dir, kindValue);
  if (!kind) return { error: "Bạn chọn loại khoản giúp mình nhé." };
  if (ref && !(await canLink(supabase, userId, profile.role, ref))) return { error: "Không tìm thấy lô hàng / việc này." };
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
    ref,
  });
  if (error) return { error: "Chưa lưu được. Bạn thử lại nhé." };
  refresh();
  return { ok: Date.now() };
}

type Supabase = Awaited<ReturnType<typeof getCurrentProfile>>["supabase"];

/** Khoản gắn vào lô hàng / việc: lô phải là đơn mình mua đã chốt, việc mình được chọn, việc máy mình ghi. */
async function canLink(supabase: Supabase, userId: string, role: string, ref: string) {
  if (!/^[0-9a-f-]{36}$/.test(ref)) return false;
  if (role === "buyer") {
    const { data } = await supabase.from("produce_offers").select("id").eq("id", ref).eq("buyer_id", userId).in("status", ["accepted", "done"]).maybeSingle();
    return !!data;
  }
  if (role === "service") {
    const { data } = await supabase.from("money_entries").select("id").eq("id", ref).eq("owner_id", userId).eq("kind", MACHINE_JOB_KIND).is("ref", null).maybeSingle();
    return !!data;
  }
  const { data } = await supabase.from("applications").select("job_id").eq("job_id", ref).eq("worker_id", userId).eq("status", "chosen").maybeSingle();
  return !!data;
}

export async function deleteEntry(formData: FormData) {
  const { supabase, userId } = await getCurrentProfile();
  if (!userId) return;
  const id = String(formData.get("id") ?? "");
  await supabase.from("money_entries").delete().eq("id", id).eq("owner_id", userId);
  // Xoá việc máy thì xoá luôn các khoản gắn vào nó
  await supabase.from("money_entries").delete().eq("ref", id).eq("owner_id", userId);
  refresh();
}
