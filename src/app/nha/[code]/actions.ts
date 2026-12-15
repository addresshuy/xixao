"use server";

import { normalizeVnPhone } from "@/lib/constants";
import { FAMILY_ERRORS } from "@/lib/family";
import { pushAfter } from "@/lib/push-after";
import { createClient } from "@/lib/supabase/server";

export type OrderState = { ok?: string; error?: string } | null;

/** Người ngoài đặt hàng: không cần đăng nhập, chỉ tên + số điện thoại. */
export async function placeOrder(_prev: OrderState, formData: FormData): Promise<OrderState> {
  const supabase = await createClient();
  const code = String(formData.get("code") ?? "");
  const name = String(formData.get("name") ?? "").trim().slice(0, 60);
  const phone = normalizeVnPhone(String(formData.get("phone") ?? ""));
  if (!name) return { error: "Bạn điền tên để người bán biết ai đặt nhé." };
  if (!phone) return { error: "Số điện thoại chưa đúng (10 số, bắt đầu bằng 0)." };
  const lines: { item: string; qty: number }[] = [];
  for (const [k, v] of formData.entries()) {
    if (!k.startsWith("qty_")) continue;
    const qty = Math.floor(Number(v));
    if (qty > 0) lines.push({ item: k.slice(4), qty });
  }
  if (!lines.length) return { error: "Bạn chọn ít nhất 1 món nhé." };
  const { data, error } = await supabase.rpc("place_family_order", { p_code: code, p_name: name, p_phone: phone, p_lines: lines });
  if (error || data !== "ok") return { error: FAMILY_ERRORS[String(data)] ?? (data === "bad" ? "Số lượng chưa đúng (tối đa 100 mỗi món)." : "Trang này không còn nhận đơn.") };
  pushAfter();
  return { ok: name };
}
