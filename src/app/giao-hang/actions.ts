"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { localPhone, normalizeVnPhone } from "@/lib/constants";
import { DELIVERY_ERRORS } from "@/lib/deliveries";
import { pushAfter } from "@/lib/push-after";
import { createClient } from "@/lib/supabase/server";

export type PlanState = { error?: string } | null;

const text = (v: FormDataEntryValue | null, max: number) => (typeof v === "string" ? v.trim().slice(0, max) || null : null);
const isUuid = (s: string) => /^[0-9a-f-]{36}$/.test(s);

async function client() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) redirect("/dang-nhap");
  return { supabase, userId };
}

/** Xếp người đi lấy hàng: người của mình hoặc tự chở. */
export async function planDelivery(_prev: PlanState, fd: FormData): Promise<PlanState> {
  const { supabase, userId } = await client();
  const offers = fd.getAll("don").map(String).filter(isUuid);
  const date = String(fd.get("ship_date") ?? "");
  if (!offers.length) return { error: DELIVERY_ERRORS.moved };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { error: "Bạn chọn ngày đi lấy nhé." };
  let name = text(fd.get("driver_name"), 60);
  let phone: string | null = null;
  if (fd.get("who") === "toi") {
    const { data: me } = await supabase.from("profiles").select("full_name, phone").eq("id", userId).single();
    name = me?.full_name ?? "Tôi tự chở";
    phone = me?.phone ? localPhone(me.phone) : null;
  } else {
    const raw = text(fd.get("driver_phone"), 20);
    const full = raw ? normalizeVnPhone(raw) : null;
    if (raw && !full) return { error: DELIVERY_ERRORS.bad_driver };
    phone = full ? localPhone(full) : null;
  }
  const replace = String(fd.get("thay") ?? "");
  const { data } = await supabase.rpc("plan_delivery", {
    p_offers: offers,
    p_name: name,
    p_phone: phone,
    p_date: date,
    p_time: text(fd.get("ship_time"), 40),
    p_to: text(fd.get("to_place"), 120),
    p_replace: isUuid(replace) ? replace : null,
  });
  const res = data as { id?: string; error?: string } | null;
  if (!res?.id) return { error: DELIVERY_ERRORS[res?.error ?? ""] ?? "Chưa lưu được. Bạn thử lại nhé." };
  pushAfter();
  refresh();
  redirect(`/giao-hang/${res.id}?moi=1`);
}

/** Đã lấy hàng ở một chỗ, bỏ dấu, hoặc hàng tới nơi. */
export async function deliveryStep(fd: FormData) {
  const { supabase } = await client();
  const id = String(fd.get("id") ?? "");
  const offer = String(fd.get("don") ?? "");
  if (!isUuid(id)) return;
  await supabase.rpc("delivery_step", { p_delivery: id, p_step: String(fd.get("step") ?? ""), p_offer: isUuid(offer) ? offer : null });
  pushAfter();
  refresh();
}

/** Nơi mua bỏ chuyến, hoặc người được giao báo không chở được. */
export async function cancelDelivery(fd: FormData) {
  const { supabase } = await client();
  const id = String(fd.get("id") ?? "");
  if (!isUuid(id)) return;
  const { data } = await supabase.rpc("cancel_delivery", { p_delivery: id });
  pushAfter();
  refresh();
  if (data === "ok") redirect("/giao-hang");
}
