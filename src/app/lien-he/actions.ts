"use server";

import { refresh } from "next/cache";
import { pushAfter } from "@/lib/push-after";
import { createClient } from "@/lib/supabase/server";

type Channel = "call" | "zalo";
const isUuid = (s: string) => /^[0-9a-f-]{36}$/.test(s);

/** Ghi lại một lượt bấm Gọi / Nhắn Zalo để đo có nối được người với việc không. */
export async function logContact(input: { toId: string; jobId: string | null; channel: Channel }) {
  if (input.channel !== "call" && input.channel !== "zalo") return;
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId || userId === input.toId) return;
  await supabase.from("contacts").insert({
    from_id: userId,
    to_id: input.toId,
    job_id: input.jobId,
    channel: input.channel,
  });
}

/**
 * Người làm bấm Gọi / Zalo trên tin việc: bên thuê nhận thông báo có tên và số điện thoại, việc vào Lịch làm.
 * Trả về true nếu đã báo cho bên thuê (để hỏi tiếp "Hẹn làm chưa?").
 */
export async function callJob(jobId: string, channel: Channel): Promise<boolean> {
  if (!isUuid(jobId)) return false;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("call_job", { p_job: jobId, p_channel: channel });
  if (error || data !== "ok") return false;
  pushAfter();
  return true;
}

export type Answer = "booked" | "open" | "no";

/** Trả lời "Hẹn làm chưa?": đã hẹn, chưa chốt, hoặc không làm việc này. */
export async function answerJob(jobId: string, answer: Answer): Promise<boolean> {
  if (!isUuid(jobId) || !["booked", "open", "no"].includes(answer)) return false;
  const supabase = await createClient();
  const { data, error } =
    answer === "no" ? await supabase.rpc("withdraw_job", { p_job: jobId }) : await supabase.rpc("book_job", { p_job: jobId, p_booked: answer === "booked" });
  if (error || data !== "ok") return false;
  pushAfter();
  refresh();
  return true;
}
