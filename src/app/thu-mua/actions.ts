"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { parseTypedMoney } from "@/lib/money";

async function me() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) redirect("/dang-nhap");
  return { supabase, userId };
}

/** Sửa giá mua hoặc bật, tắt một loại ngay trên quầy. Giá gõ theo ngàn đồng một ký. */
export async function quickBuy(id: string, change: { min?: string; max?: string; open?: boolean }): Promise<{ error?: string }> {
  const { supabase, userId } = await me();
  if (!/^[0-9a-f-]{36}$/.test(id)) return { error: "Không tìm thấy." };
  const row: { price_min?: number; price_max?: number | null; status?: string; updated_at: string } = { updated_at: new Date().toISOString() };
  if (change.min !== undefined) {
    const min = parseTypedMoney(change.min, "ngan");
    const max = parseTypedMoney(change.max ?? "", "ngan");
    const bad = (n: number) => n < 100 || n > 10_000_000;
    if (min == null || min === "invalid" || max === "invalid" || bad(min) || (max != null && bad(max))) return { error: "Giá chưa đúng. Ví dụ gõ 12 là 12.000đ một ký." };
    if (max != null && max < min) return { error: "Giá cao nhất phải lớn hơn giá thấp nhất." };
    row.price_min = min;
    row.price_max = max;
  }
  if (change.open !== undefined) row.status = change.open ? "open" : "closed";
  const { data, error } = await supabase.from("buy_requests").update(row).eq("id", id).eq("buyer_id", userId).select("id").maybeSingle();
  if (error || !data) return { error: "Chưa lưu được, bạn thử lại nhé." };
  refresh();
  return {};
}

/** Giá không đổi: ghi lại là giá hôm nay cho bà con yên tâm. */
export async function confirmBuyPrices() {
  const { supabase, userId } = await me();
  await supabase.from("buy_requests").update({ price_at: new Date().toISOString() }).eq("buyer_id", userId).eq("status", "open");
  refresh();
}
