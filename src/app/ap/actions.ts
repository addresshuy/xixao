"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { pushAfter } from "@/lib/push-after";

export type HamletState = { error?: string } | null;

/** Chọn ấp có sẵn (id) hoặc gõ tên ấp mới. Xong thì vào trang ấp. */
export async function chooseHamlet(_prev: HamletState, formData: FormData): Promise<HamletState> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims?.sub) redirect("/dang-nhap");
  const id = String(formData.get("hamlet_id") ?? "");
  const name = String(formData.get("name") ?? "").trim();
  const useName = id === "moi" || !/^[0-9a-f-]{36}$/.test(id);
  if (useName && name.length < 2) return { error: "Bạn chọn ấp, hoặc gõ tên ấp nhà mình nhé." };
  const { data: hamlet, error } = await supabase.rpc("set_my_hamlet", useName ? { p_name: name } : { p_hamlet: id });
  if (error || !hamlet) return { error: "Chưa lưu được. Bạn xem lại xã trong hồ sơ rồi thử lại nhé." };
  (await cookies()).delete("xx-ap");
  const back = String(formData.get("back") ?? "");
  refresh();
  redirect(back.startsWith("/") && !back.startsWith("//") ? back : `/ap/${hamlet}`);
}

/** Bấm "Tôi biết nhà này" (hoặc sửa quan hệ). */
export async function vouchFor(_prev: { msg?: string; ok?: boolean } | null, formData: FormData) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims?.sub) redirect("/dang-nhap");
  const to = String(formData.get("to") ?? "");
  if (!/^[0-9a-f-]{36}$/.test(to)) return null;
  const relations = formData.getAll("relations").map(String);
  const { data: res, error } = await supabase.rpc("vouch", { p_to: to, p_relations: relations });
  const MSG: Record<string, string> = {
    ok: "Đã ghi nhận. Cảm ơn bạn đã đứng ra nói cho bà con.",
    far: "Chỉ bà con cùng ấp hoặc ở gần trong 5 cây số mới xác nhận được.",
    limit: "Bạn đã xác nhận đủ 30 nhà. Rút bớt nhà khác trước nhé.",
    self: "Đây là hồ sơ của bạn.",
  };
  if (!error && res === "ok") {
    pushAfter();
    refresh();
  }
  return { msg: MSG[res as string] ?? "Chưa ghi được. Bạn thử lại nhé.", ok: !error && res === "ok" };
}

export async function unvouch(formData: FormData) {
  const supabase = await createClient();
  const to = String(formData.get("to") ?? "");
  if (!/^[0-9a-f-]{36}$/.test(to)) return;
  await supabase.rpc("unvouch", { p_to: to });
  refresh();
}
