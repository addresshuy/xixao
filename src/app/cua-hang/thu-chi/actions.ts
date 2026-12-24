"use server";

import { refresh } from "next/cache";
import { todayVN } from "@/lib/constants";
import { parseMoneyInput } from "@/lib/money";
import { createClient } from "@/lib/supabase/server";

export type SaleState = { ok?: number; error?: string } | null;

/** Ghi bán một món vào sổ thu chi: món nào, mấy cái, được bao nhiêu tiền. */
export async function addSale(_prev: SaleState, fd: FormData): Promise<SaleState> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const userId = auth?.claims?.sub;
  if (!userId) return { error: "Bạn đăng nhập lại giúp mình nhé." };
  const id = String(fd.get("product") ?? "");
  if (!/^[0-9a-f-]{36}$/.test(id)) return { error: "Bạn chọn món đã bán nhé." };
  const { data: p } = await supabase.from("supply_products").select("id, name").eq("id", id).eq("owner_id", userId).maybeSingle();
  if (!p) return { error: "Món này không còn trong cửa hàng." };
  const qty = Number(String(fd.get("qty") ?? "").trim().replace(",", "."));
  if (!(qty >= 0.01 && qty <= 100_000)) return { error: "Số lượng chưa đúng. Ví dụ gõ 2 hoặc 1,5." };
  const amount = parseMoneyInput(String(fd.get("amount") ?? ""));
  if (amount == null || amount === "invalid" || amount <= 0) return { error: "Số tiền chưa đúng." };
  const date = String(fd.get("spent_on") ?? "");
  const today = todayVN();
  const who = String(fd.get("who") ?? "").trim();
  const { error } = await supabase.from("money_entries").insert({
    owner_id: userId,
    dir: "thu",
    kind: "ban_hang",
    amount,
    qty: Math.round(qty * 100) / 100,
    ref: p.id,
    note: [p.name, who].filter(Boolean).join(", ").slice(0, 120),
    spent_on: /^\d{4}-\d{2}-\d{2}$/.test(date) && date <= today ? date : today,
  });
  if (error) return { error: "Chưa lưu được. Bạn thử lại nhé." };
  refresh();
  return { ok: Date.now() };
}
