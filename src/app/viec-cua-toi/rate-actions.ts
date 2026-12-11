"use server";

import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { pushAfter } from "@/lib/push-after";

/** Chủ ruộng chấm sao người đã liên hệ về tin của mình (1–5 sao, chấm lại được). */
export async function rateWorker(formData: FormData) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) redirect("/dang-nhap");
  const jobId = String(formData.get("job_id") ?? "");
  const toId = String(formData.get("to_id") ?? "");
  const stars = Number(formData.get("stars"));
  if (!jobId || !toId || !Number.isInteger(stars) || stars < 1 || stars > 5) return;

  const { data: existing } = await supabase
    .from("ratings")
    .select("id")
    .eq("job_id", jobId)
    .eq("from_id", userId)
    .eq("to_id", toId)
    .maybeSingle();
  if (existing) await supabase.from("ratings").update({ stars }).eq("id", existing.id);
  else await supabase.from("ratings").insert({ job_id: jobId, from_id: userId, to_id: toId, stars });
  refresh();
}

/** Chủ ruộng chọn / để sau / bỏ chọn / báo không tới. */
export async function decideApplication(formData: FormData) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims?.sub) redirect("/dang-nhap");
  const jobId = String(formData.get("job_id") ?? "");
  const workerId = String(formData.get("worker_id") ?? "");
  const decision = String(formData.get("decision") ?? "");
  if (!jobId || !workerId || !["chosen", "later", "pending", "no_show"].includes(decision)) return;
  await supabase.rpc("decide_application", { p_job: jobId, p_worker: workerId, p_decision: decision });
  pushAfter();
  refresh();
}
