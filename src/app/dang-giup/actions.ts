"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { HELP_ERRORS } from "@/lib/help";
import { pushAfter } from "@/lib/push-after";
import { createClient } from "@/lib/supabase/server";

export type HelpState = { error?: string; ok?: string } | null;

const text = (v: FormDataEntryValue | null, max: number) => (typeof v === "string" ? v.trim().slice(0, max) || null : null);
const isUuid = (v: string) => /^[0-9a-f-]{36}$/.test(v);

async function client() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) redirect("/dang-nhap");
  return { supabase, userId };
}

/** Thêm cô chú vào danh sách lo giùm. Bắt buộc tick "đã hỏi ý". */
export async function addHelped(_prev: HelpState, formData: FormData): Promise<HelpState> {
  const { supabase } = await client();
  if (formData.get("consent") !== "1") return { error: "Bạn hỏi ý cô chú trước rồi tick ô đồng ý nhé." };
  const name = text(formData.get("full_name"), 60);
  if (!name) return { error: HELP_ERRORS.bad };
  const { data, error } = await supabase.rpc("add_helped_person", {
    p_name: name,
    p_relation: text(formData.get("relation"), 60),
    p_phone: text(formData.get("phone"), 15),
    p_commune: text(formData.get("commune"), 80),
    p_lat: null,
    p_lng: null,
  });
  const res = data as { id?: string; error?: string } | null;
  if (error || !res?.id) return { error: HELP_ERRORS[res?.error ?? ""] ?? "Chưa lưu được, bạn thử lại nhé." };
  refresh();
  return { ok: `Đã thêm ${name}. Giờ bạn đăng tin giùm được rồi.` };
}

export async function removeHelped(formData: FormData) {
  const { supabase, userId } = await client();
  const id = String(formData.get("id") ?? "");
  if (isUuid(id)) await supabase.from("helped_people").delete().eq("id", id).eq("helper_id", userId);
  refresh();
}

/** Bật / tắt "bà con gần đây nhờ tôi đăng giùm được". */
export async function setHelper(formData: FormData) {
  const { supabase, userId } = await client();
  await supabase.from("profiles").update({ is_helper: formData.get("on") === "1" }).eq("id", userId);
  refresh();
}

/** Người đăng giúp trả lời lời nhờ: đã đăng xong / không giúp được. Người nhờ nhận thông báo. */
export async function answerRequest(formData: FormData) {
  const { supabase } = await client();
  const id = String(formData.get("id") ?? "");
  if (!isUuid(id)) return;
  await supabase.rpc("answer_help_request", { p_id: id, p_status: formData.get("status") === "done" ? "done" : "declined", p_url: null });
  pushAfter();
  refresh();
}

/** Nhờ người đăng giúp gần mình đăng giùm: nói 1 câu. */
export async function requestHelp(_prev: HelpState, formData: FormData): Promise<HelpState> {
  const { supabase } = await client();
  const to = String(formData.get("to") ?? "");
  if (!isUuid(to)) return { error: "Bạn chọn người nhờ đăng giùm nhé." };
  const body = text(formData.get("body"), 500);
  if (!body) return { error: "Bạn nói hoặc gõ cần đăng gì nhé (VD: cần 3 người cắt lúa thứ Bảy)." };
  const kind = String(formData.get("kind") ?? "khac");
  const { data } = await supabase.rpc("request_help", { p_to: to, p_kind: ["viec", "ban", "khac"].includes(kind) ? kind : "khac", p_body: body });
  if (data !== "ok") return { error: HELP_ERRORS[String(data)] ?? "Chưa gửi được, bạn thử lại nhé." };
  pushAfter();
  refresh();
  return { ok: "Đã nhờ. Người ta đăng xong sẽ báo cho bạn." };
}

/** Bấm "Đăng giùm" trên lời nhờ: đưa người nhờ vào danh sách lo giùm (nếu chưa có) rồi mở form đăng cho họ. */
export async function postForRequest(formData: FormData) {
  const { supabase, userId } = await client();
  const id = String(formData.get("id") ?? "");
  if (!isUuid(id)) return;
  const { data: req } = await supabase.from("help_requests").select("kind, from_id").eq("id", id).eq("to_id", userId).maybeSingle();
  if (!req) return;
  const { data: p } = await supabase.from("profiles").select("full_name, phone, commune, lat, lng").eq("id", req.from_id).maybeSingle();
  if (!p?.full_name) return;
  const phone = p.phone ? "0" + String(p.phone).replace(/^\+?84/, "") : null;
  const { data: list } = await supabase.from("helped_people").select("id, full_name, phone").eq("helper_id", userId);
  let pid = (list ?? []).find((x) => (phone && x.phone === phone) || (!phone && x.full_name === p.full_name))?.id ?? null;
  if (!pid) {
    const { data } = await supabase.rpc("add_helped_person", {
      p_name: p.full_name,
      p_relation: "Nhờ qua app",
      p_phone: phone,
      p_commune: p.commune,
      p_lat: p.lat,
      p_lng: p.lng,
    });
    const res = data as { id?: string; error?: string } | null;
    if (!res?.id) redirect(`/dang-giup?loi=${res?.error ?? "bad"}`);
    pid = res.id;
  }
  refresh();
  redirect(req.kind === "ban" ? `/cho/ban?cho=${pid}` : `/dang-viec?cho=${pid}`);
}
