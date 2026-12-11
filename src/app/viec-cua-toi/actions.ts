"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

const ALLOWED = ["open", "filled", "done"] as const;
type Status = (typeof ALLOWED)[number];

export async function setJobStatus(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  const status = String(formData.get("status") ?? "") as Status;
  if (!id || !ALLOWED.includes(status)) return;

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) return;

  // RLS cũng chặn, nhưng lọc theo owner_id cho chắc.
  await supabase.from("jobs").update({ status }).eq("id", id).eq("owner_id", userId);
  // Về lại trang không có ?moi=1 để dòng "Đã đăng việc" không hiện mãi.
  redirect("/viec-cua-toi");
}
