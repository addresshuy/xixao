"use server";

import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { pushAfter } from "@/lib/push-after";
import { todayVN } from "@/lib/constants";
import { parseWageInput } from "@/lib/wage";

export type SwapState = { msg?: string; ok?: boolean } | null;

const uuid = (v: FormDataEntryValue | null) => (typeof v === "string" && /^[0-9a-f-]{36}$/.test(v) ? v : null);
const num = (v: FormDataEntryValue | null) => Number(String(v ?? "").replace(",", "."));

async function client() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims?.sub) redirect("/dang-nhap");
  return supabase;
}

/** Ghi tay một dòng vần công (người kia phải xác nhận), hoặc ghi đã trả tiền thay công. */
export async function addSwap(_prev: SwapState, formData: FormData): Promise<SwapState> {
  const supabase = await client();
  const other = uuid(formData.get("other"));
  const dir = String(formData.get("dir") ?? "");
  const days = num(formData.get("days"));
  if (!other) return { msg: "Bạn chọn người giúp mình nhé." };
  if (!(days > 0 && days <= 60)) return { msg: "Số công từ 0,5 đến 60." };
  let amount: number | null = null;
  if (dir === "tra_tien") {
    const a = parseWageInput(String(formData.get("amount") ?? ""));
    if (a == null || a === "invalid") return { msg: "Bạn gõ số tiền đã trả. Ví dụ 250 là 250.000đ." };
    amount = a;
  }
  const { data: res, error } = await supabase.rpc("add_swap", {
    p_other: other,
    p_dir: dir,
    p_days: days,
    p_task: String(formData.get("task") ?? "").slice(0, 80) || null,
    p_amount: amount,
  });
  if (error || res !== "ok")
    return { msg: res === "not_near" ? "Chỉ ghi được với bà con cùng ấp, hoặc người đã có trong sổ với mình." : "Chưa ghi được. Bạn thử lại nhé." };
  pushAfter();
  refresh();
  return { msg: "Đã ghi. Chờ người kia bấm xác nhận.", ok: true };
}

export async function confirmSwap(formData: FormData) {
  const supabase = await client();
  const id = uuid(formData.get("id"));
  if (!id) return;
  await supabase.rpc("confirm_swap", { p_entry: id, p_ok: formData.get("ok") === "1" });
  pushAfter();
  refresh();
}

export async function cancelSwap(formData: FormData) {
  const supabase = await client();
  const id = uuid(formData.get("id"));
  if (!id) return;
  await supabase.rpc("cancel_swap", { p_entry: id });
  refresh();
}

/** Lập nhóm vần công với bà con cùng ấp. */
export async function createGroup(_prev: SwapState, formData: FormData): Promise<SwapState> {
  const supabase = await client();
  const name = String(formData.get("name") ?? "").trim();
  const members = formData.getAll("members").map(String).filter((x) => /^[0-9a-f-]{36}$/.test(x));
  if (name.length < 2) return { msg: "Bạn đặt tên nhóm, ví dụ “Nhóm cấy đầu kênh”." };
  if (members.length < 1) return { msg: "Chọn ít nhất 1 nhà để đổi công với mình." };
  if (members.length > 11) return { msg: "Một nhóm tối đa 12 nhà." };
  const { data: g, error } = await supabase.rpc("create_swap_group", { p_name: name, p_members: members });
  if (error || !g) return { msg: "Chưa lập được nhóm. Bạn thử lại nhé." };
  pushAfter();
  refresh();
  redirect(`/van-cong/nhom/${g}`);
}

/** Chọn ngày cả nhóm qua làm ruộng nhà mình (người lập nhóm sửa giúp được cho mọi nhà). */
export async function setTurn(_prev: SwapState, formData: FormData): Promise<SwapState> {
  const supabase = await client();
  const group = uuid(formData.get("group"));
  const user = uuid(formData.get("user"));
  const date = String(formData.get("work_date") ?? "");
  if (!group || !user) return null;
  if (date && (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date < todayVN(-60))) return { msg: "Ngày chưa đúng." };
  const cong = num(formData.get("cong"));
  const { data: res, error } = await supabase.rpc("set_swap_turn", {
    p_group: group,
    p_user: user,
    p_date: date || null,
    p_cong: cong > 0 ? cong : null,
    p_note: String(formData.get("note") ?? "").slice(0, 80) || null,
  });
  if (error || res !== "ok") return { msg: "Chưa lưu được. Bạn thử lại nhé." };
  refresh();
  return { msg: "Đã lưu lịch.", ok: true };
}

export async function notifyGroup(_prev: SwapState, formData: FormData): Promise<SwapState> {
  const supabase = await client();
  const group = uuid(formData.get("group"));
  if (!group) return null;
  const { data: res, error } = await supabase.rpc("notify_swap_group", { p_group: group, p_text: String(formData.get("text") ?? "").slice(0, 160) });
  if (error) return { msg: "Chưa gửi được. Bạn thử lại nhé." };
  if (res === "wait") return { msg: "Nhóm vừa được báo rồi. Một tiếng sau báo lại được." };
  if (res !== "ok") return { msg: "Chưa gửi được." };
  pushAfter();
  return { msg: "Đã báo cả nhóm.", ok: true };
}

export async function leaveGroup(formData: FormData) {
  const supabase = await client();
  const group = uuid(formData.get("group"));
  if (!group) return;
  await supabase.rpc("leave_swap_group", { p_group: group });
  refresh();
  redirect("/van-cong");
}
