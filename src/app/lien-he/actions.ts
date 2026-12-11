"use server";

import { createClient } from "@/lib/supabase/server";

/** Ghi lại một lượt bấm Gọi / Nhắn Zalo để đo match rate. */
export async function logContact(input: { toId: string; jobId: string | null; channel: "call" | "zalo" }) {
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
