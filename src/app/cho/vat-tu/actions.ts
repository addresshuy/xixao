"use server";

import { refresh } from "next/cache";
import { pushAfter } from "@/lib/push-after";
import { createClient } from "@/lib/supabase/server";

const isUuid = (v: unknown): v is string => typeof v === "string" && /^[0-9a-f-]{36}$/.test(v);

export async function callShop(shop: string, product: string | null, channel: "call" | "zalo") {
  if (!isUuid(shop) || (product != null && !isUuid(product)) || (channel !== "call" && channel !== "zalo")) return;
  const supabase = await createClient();
  const { data } = await supabase.rpc("call_shop", { p_shop: shop, p_product: product, p_channel: channel });
  if (data === "ok") pushAfter();
}

/** Ghi "đã mua ở đây": ưng hay chưa, có đưa hoá đơn không. */
export async function reviewShop(fd: FormData) {
  const shop = fd.get("shop");
  const good = fd.get("good");
  if (!isUuid(shop) || (good !== "1" && good !== "0")) return;
  const supabase = await createClient();
  await supabase.rpc("review_shop", { p_shop: shop, p_good: good === "1", p_invoice: fd.get("invoice") === "1" });
  refresh();
}

/** Quản trị viên ẩn hoặc hiện lại một món. Quyền kiểm tra trong hàm SQL. */
export async function hideSupply(fd: FormData) {
  const id = fd.get("id");
  if (!isUuid(id)) return;
  const supabase = await createClient();
  await supabase.rpc("admin_hide_supply", { p_id: id, p_hide: fd.get("hide") === "1" });
  refresh();
}
