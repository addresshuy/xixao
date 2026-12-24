"use server";

import { refresh } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { pushAfter } from "@/lib/push-after";
import { HELP_LIMIT, LEADER_LIMIT } from "@/lib/help";

/** Việc của quản trị viên: ẩn tin / bài, khoá / mở khoá tài khoản, bỏ qua báo cáo, trao / gỡ huy hiệu Nông dân giỏi. Quyền kiểm tra trong hàm SQL. */
export async function adminAction(formData: FormData) {
  const supabase = await createClient();
  const kind = String(formData.get("kind") ?? "");
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  if (kind === "hide") await supabase.rpc("admin_hide_job", { p_job: id, p_hide: true });
  else if (kind === "unhide") await supabase.rpc("admin_hide_job", { p_job: id, p_hide: false });
  else if (kind === "hide_market") await supabase.rpc("admin_hide_listing", { p_id: id, p_hide: true });
  else if (kind === "hide_post") await supabase.rpc("admin_hide_post", { p_kind: "post", p_id: id, p_hide: true });
  else if (kind === "hide_comment") await supabase.rpc("admin_hide_post", { p_kind: "comment", p_id: id, p_hide: true });
  else if (kind === "hide_tip") await supabase.rpc("admin_hide_post", { p_kind: "tip", p_id: id, p_hide: true });
  else if (kind === "expert_on")
    await supabase.rpc("admin_set_expert", { p_profile: id, p_on: true, p_note: String(formData.get("note") ?? "").slice(0, 120) || null });
  else if (kind === "expert_off") await supabase.rpc("admin_set_expert", { p_profile: id, p_on: false });
  else if (kind === "ban") await supabase.rpc("admin_ban", { p_profile: id, p_ban: true });
  else if (kind === "unban") await supabase.rpc("admin_ban", { p_profile: id, p_ban: false });
  else if (kind === "license_ok" || kind === "license_no") {
    const until = String(formData.get("until") ?? "");
    await supabase.rpc("admin_check_license", {
      p_owner: id,
      p_ok: kind === "license_ok",
      p_until: /^\d{4}-\d{2}-\d{2}$/.test(until) ? until : null,
      p_reason: String(formData.get("reason") ?? "").slice(0, 200) || null,
    });
    pushAfter();
  } else if (kind === "leader_on") {
    const digits = id.replace(/\D/g, "").replace(/^0/, "84");
    const { data: who } = await supabase.from("profiles").select("id").eq("phone", digits).maybeSingle();
    if (who) await supabase.rpc("admin_set_help_limit", { p_user: who.id, p_limit: LEADER_LIMIT });
  } else if (kind === "leader_off") await supabase.rpc("admin_set_help_limit", { p_user: id, p_limit: HELP_LIMIT });
  else if (kind === "dismiss") await supabase.rpc("admin_dismiss_report", { p_report: Number(id) });
  refresh();
}
