"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { REPORT_REASONS } from "@/lib/reports";

export type ReportState = { msg: string; ok: boolean } | null;

/** Gửi báo cáo một tin việc / tin chợ / bài bảng tin và/hoặc một người. Mỗi người chỉ báo 1 lần cho mỗi tin / mỗi người. */
export async function submitReport(_prev: ReportState, formData: FormData): Promise<ReportState> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) redirect("/dang-nhap");
  const jobId = String(formData.get("job_id") ?? "") || null;
  const profileId = String(formData.get("profile_id") ?? "") || null;
  const listingId = String(formData.get("listing_id") ?? "") || null;
  const requestId = String(formData.get("request_id") ?? "") || null;
  const postId = String(formData.get("post_id") ?? "") || null;
  const commentRaw = Number(formData.get("comment_id") ?? NaN);
  const commentId = Number.isInteger(commentRaw) ? commentRaw : null;
  const tipId = String(formData.get("tip_id") ?? "") || null;
  const code = String(formData.get("reason_code") ?? "");
  const note = String(formData.get("reason") ?? "").trim().slice(0, 300) || null;
  if (!jobId && !profileId && !listingId && !requestId && !postId && commentId == null && !tipId) return null;
  if (!REPORT_REASONS.some((r) => r.value === code)) return { msg: "Bạn chọn 1 lý do giúp mình nhé.", ok: false };
  if (code === "khac" && !note) return { msg: "Bạn ghi thêm vài chữ lý do nhé.", ok: false };
  if (profileId === userId) return { msg: "Bạn không tự báo cáo mình được.", ok: false };
  const { error } = await supabase
    .from("reports")
    .insert({ reporter_id: userId, job_id: jobId, profile_id: profileId, listing_id: listingId, request_id: requestId, post_id: postId, comment_id: commentId, tip_id: tipId, reason_code: code, reason: note });
  if (error?.code === "23505") return { msg: "Bạn đã báo cáo rồi. Ban quản trị đang xem.", ok: true };
  if (error) return { msg: "Chưa gửi được. Bạn thử lại nhé.", ok: false };
  return { msg: "Đã gửi báo cáo. Cảm ơn bạn, ban quản trị sẽ xem trong ngày.", ok: true };
}
