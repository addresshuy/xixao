"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { COMMUNITY_ERRORS, communityKind } from "@/lib/community";
import { parseMoneyInput } from "@/lib/money";
import { pushAfter } from "@/lib/push-after";
import { createClient } from "@/lib/supabase/server";

export type TaskState = { error?: string; ok?: string } | null;

const text = (v: FormDataEntryValue | null, max: number) => (typeof v === "string" ? v.trim().slice(0, max) || null : null);
const isUuid = (s: string) => /^[0-9a-f-]{36}$/.test(s);

async function client() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) redirect("/dang-nhap");
  return { supabase, userId };
}

/** Rủ bà con trong ấp làm việc chung. */
export async function postTask(_prev: TaskState, formData: FormData): Promise<TaskState> {
  const { supabase } = await client();
  const kind = String(formData.get("kind") ?? "");
  if (!communityKind(kind)) return { error: "Bạn chọn loại việc nhé." };
  const date = String(formData.get("work_date") ?? "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { error: COMMUNITY_ERRORS.bad_date };
  const time = String(formData.get("work_time") ?? "");
  const peopleRaw = String(formData.get("people") ?? "").trim();
  const people = peopleRaw ? Number(peopleRaw) : null;
  if (people != null && (!Number.isInteger(people) || people < 1 || people > 200)) return { error: "Số người cần từ 1 tới 200." };
  let fee: number | null = null;
  if (kind === "bom_nuoc") {
    const f = parseMoneyInput(String(formData.get("fee") ?? ""));
    if (f === "invalid" || (f != null && f < 1000)) return { error: "Tiền bơm chưa đúng. Ví dụ: 3tr hoặc 3.000.000." };
    fee = f;
  }
  const { data } = await supabase.rpc("post_community_task", {
    p_kind: kind,
    p_title: text(formData.get("title"), 80),
    p_note: text(formData.get("note"), 500),
    p_date: date,
    p_time: /^\d{2}:\d{2}$/.test(time) ? time : null,
    p_place: text(formData.get("place"), 80),
    p_people: people,
    p_bring: text(formData.get("bring"), 120),
    p_fee: fee,
  });
  const res = data as { id?: string; error?: string } | null;
  if (!res?.id) return { error: COMMUNITY_ERRORS[res?.error ?? ""] ?? "Chưa đăng được, bạn thử lại nhé." };
  pushAfter();
  refresh();
  redirect(`/viec-chung/${res.id}?moi=1`);
}

/** Tôi tham gia / Nhà tôi góp. */
export async function joinTask(_prev: TaskState, formData: FormData): Promise<TaskState> {
  const { supabase } = await client();
  const task = String(formData.get("task") ?? "");
  const role = formData.get("role") === "give" ? "give" : "join";
  const note = text(formData.get("note"), 120);
  if (role === "give" && !note) return { error: "Bạn ghi nhà mình góp gì nhé (VD: 2 bao cát, 500 ngàn, nồi lớn)." };
  const areaRaw = String(formData.get("area") ?? "").trim().replace(",", ".");
  const area = areaRaw ? Number(areaRaw) : null;
  if (area != null && (!Number.isFinite(area) || area <= 0 || area > 10000)) return { error: "Diện tích chưa đúng (tính bằng công)." };
  if (!isUuid(task)) return { error: COMMUNITY_ERRORS.bad };
  const { data } = await supabase.rpc("join_community_task", { p_task: task, p_role: role, p_note: note, p_area: area });
  if (data !== "ok") return { error: COMMUNITY_ERRORS[String(data)] ?? "Chưa ghi được, bạn thử lại nhé." };
  pushAfter();
  refresh();
  return { ok: role === "join" ? "Đã ghi bạn tham gia. Người rủ đã được báo." : "Đã ghi phần nhà bạn góp." };
}

export async function leaveTask(formData: FormData) {
  const { supabase } = await client();
  const task = String(formData.get("task") ?? "");
  const role = formData.get("role") === "give" ? "give" : "join";
  if (isUuid(task)) await supabase.rpc("leave_community_task", { p_task: task, p_role: role });
  refresh();
}

/** Người rủ báo xong: ai không tick "có tới" thì không ghi công. */
export async function finishTask(formData: FormData) {
  const { supabase } = await client();
  const task = String(formData.get("task") ?? "");
  const all = formData.getAll("member").map(String).filter(isUuid);
  const came = new Set(formData.getAll("came").map(String));
  if (isUuid(task)) await supabase.rpc("finish_community_task", { p_task: task, p_absent: all.filter((m) => !came.has(m)) });
  pushAfter();
  refresh();
}

export async function cancelTask(formData: FormData) {
  const { supabase } = await client();
  const task = String(formData.get("task") ?? "");
  if (isUuid(task)) await supabase.rpc("cancel_community_task", { p_task: task });
  pushAfter();
  refresh();
}
