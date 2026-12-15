"use server";

import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { pushAfter } from "@/lib/push-after";

export type ApplyState = { msg?: string; ok?: boolean } | null;

const APPLY_MSG: Record<string, string> = {
  ok: "Đã nhận việc. Chủ ruộng sẽ chọn người, bạn xem ở mục Việc tôi nhận.",
  limit: "Bạn đang chờ 5 việc rồi. Đợi chủ ruộng chọn, hoặc rút bớt việc khác trước nhé.",
  not_open: "Tin này đã đủ người hoặc đã qua ngày làm.",
  own: "Đây là tin của bạn.",
  not_worker: "Chỉ người lao động mới nhận việc được. Tin đổi công thì bà con cùng ấp nhận được.",
  not_hamlet: "Tin đổi công này chỉ dành cho bà con cùng ấp.",
};

/** Người làm bấm "Tôi nhận việc này". */
export async function applyJob(_prev: ApplyState, formData: FormData): Promise<ApplyState> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims?.sub) redirect("/dang-nhap");
  const jobId = String(formData.get("job_id") ?? "");
  if (!jobId) return null;
  const { data: res, error } = await supabase.rpc("apply_job", { p_job: jobId });
  if (error) return { msg: "Chưa nhận được. Bạn thử lại nhé." };
  if (res === "ok") {
    pushAfter();
    refresh();
  }
  return { msg: APPLY_MSG[res as string] ?? "Chưa nhận được. Bạn thử lại nhé.", ok: res === "ok" };
}

/** Người làm rút: không đi được nữa. */
export async function withdrawJob(formData: FormData) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims?.sub) redirect("/dang-nhap");
  const jobId = String(formData.get("job_id") ?? "");
  if (!jobId) return;
  await supabase.rpc("withdraw_job", { p_job: jobId });
  pushAfter();
  refresh();
}
