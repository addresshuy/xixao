"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { pushAfter } from "@/lib/push-after";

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
  const { data: job } = await supabase
    .from("jobs")
    .update({ status })
    .eq("id", id)
    .eq("owner_id", userId)
    .select("plot_id, task_keys")
    .maybeSingle();
  // Làm xong tin gắn với thửa: tự tích "đã xong" các việc trong danh sách việc của thửa
  if (status === "done" && job?.plot_id && job.task_keys?.length) {
    const { data: plot } = await supabase.from("plots").select("done_tasks").eq("id", job.plot_id).eq("owner_id", userId).maybeSingle();
    if (plot) {
      const done = [...new Set([...(plot.done_tasks ?? []), ...job.task_keys])];
      await supabase.from("plots").update({ done_tasks: done }).eq("id", job.plot_id).eq("owner_id", userId);
    }
  }
  pushAfter();
  // Về lại trang không có ?moi=1 để dòng "Đã đăng việc" không hiện mãi.
  refresh();
  redirect("/viec-cua-toi");
}
