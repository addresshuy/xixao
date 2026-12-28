"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { buyKind } from "@/lib/retail";
import { createClient } from "@/lib/supabase/server";

export type PlaceState = { error?: string } | null;

const text = (v: FormDataEntryValue | null, max: number) => (typeof v === "string" ? v.trim().slice(0, max) || null : null);

/** Ghi mình mua cho chợ đầu mối, siêu thị, bách hoá, hay là thương lái lớn bán cho chợ nào; nhận hàng ở đâu, giờ nào. */
export async function saveBuyPlace(_prev: PlaceState, fd: FormData): Promise<PlaceState> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) redirect("/dang-nhap");
  const kind = buyKind(String(fd.get("buy_kind") ?? ""));
  if (!kind) return { error: "Bạn chọn một nơi giúp mình nhé." };
  const market = kind.value === "thuong_lai" ? text(fd.get("buy_market"), 120) : null;
  if (kind.value === "thuong_lai" && !market) return { error: "Bạn ghi giúp mình bán hàng cho chợ đầu mối nào nhé." };
  const { data: row, error } = await supabase
    .from("profiles")
    .update({ buy_kind: kind.value, buy_market: market, receive_place: text(fd.get("receive_place"), 120), receive_hours: text(fd.get("receive_hours"), 60) })
    .eq("id", userId)
    .eq("role", "buyer")
    .select("buy_truck")
    .maybeSingle();
  if (error || !row) return { error: "Chưa lưu được. Bạn thử lại nhé." };
  refresh();
  redirect(row.buy_truck == null ? "/ho-so/xe-thu-mua" : "/thu-mua");
}
