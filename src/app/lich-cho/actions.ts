"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { addDays, todayVN } from "@/lib/constants";
import { hasSlot, readSlot, slotLabel } from "@/lib/gio";
import { saveSlotRow } from "@/lib/gio-luu";
import { parseMoneyInput } from "@/lib/money";
import { pushAfter } from "@/lib/push-after";
import { createClient } from "@/lib/supabase/server";

export type LichState = { error?: string } | null;
const isUuid = (s: string) => /^[0-9a-f-]{36}$/.test(s);
const text = (v: FormDataEntryValue | null, max: number) => (typeof v === "string" ? v.trim().replace(/\s+/g, " ").slice(0, max) || null : null);

async function client() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) redirect("/dang-nhap");
  return { supabase, userId };
}

/** Ghi một chuyến nhận ngoài app. */
export async function addOwnTrip(_prev: LichState, fd: FormData): Promise<LichState> {
  const { supabase, userId } = await client();
  const today = todayVN();
  const date = String(fd.get("trip_date") ?? "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date < addDays(today, -60) || date > addDays(today, 365)) return { error: "Ngày chở chưa đúng, bạn chọn lại nhé." };
  const goods = text(fd.get("goods"), 80);
  if (!goods || goods.length < 2) return { error: "Bạn ghi chở gì nhé. Ví dụ: Lúa 2 tấn." };
  const phone = String(fd.get("phone") ?? "").replace(/[\s.-]/g, "").replace(/^\+?84/, "0");
  if (phone && !/^0\d{9}$/.test(phone)) return { error: "Số điện thoại cần đủ 10 số, bắt đầu bằng 0." };
  const amount = parseMoneyInput(String(fd.get("amount") ?? ""));
  if (amount === "invalid" || (amount != null && (amount <= 0 || amount > 1e9))) return { error: "Giá chở chưa đúng. Gõ 550 là 550 ngàn." };
  const slot = readSlot(fd);
  const { data: row, error } = await supabase.from("own_trips").insert({
    owner_id: userId,
    trip_date: date,
    trip_time: slotLabel(slot),
    goods,
    who: text(fd.get("who"), 60),
    phone: phone || null,
    from_place: text(fd.get("from_place"), 120),
    to_place: text(fd.get("to_place"), 120),
    amount,
  }).select("id").single();
  if (error) return { error: "Chưa lưu được. Bạn thử lại nhé." };
  if (hasSlot(slot)) await saveSlotRow(supabase, userId, "own_trip", row.id, slot);
  refresh();
  redirect(`/lich-cho?ngay=${date < today ? today : date}`);
}

export async function deleteOwnTrip(fd: FormData) {
  const { supabase, userId } = await client();
  const id = String(fd.get("id") ?? "");
  if (isUuid(id)) {
    await supabase.from("own_trips").delete().eq("id", id).eq("owner_id", userId);
    await supabase.from("work_times").delete().eq("user_id", userId).eq("kind", "own_trip").eq("ref", id);
  }
  refresh();
}

const cost = (v: FormDataEntryValue | null) => {
  const n = parseMoneyInput(String(v ?? ""));
  return n === "invalid" || (n != null && (n < 0 || n > 1e9)) ? null : (n ?? 0);
};

/** Giao xong: nhận tiền chưa, tốn xăng dầu, người phụ bao nhiêu. Chỉ mình thấy phần tốn. */
export async function saveDone(_prev: LichState, fd: FormData): Promise<LichState> {
  const { supabase, userId } = await client();
  const id = String(fd.get("id") ?? "");
  const own = fd.get("kind") === "own";
  if (!isUuid(id)) return { error: "Không tìm thấy chuyến này." };
  const paid = fd.get("paid") === "1";
  if (!paid && fd.get("paid") !== "0") return { error: "Bạn chọn đã nhận tiền chưa nhé." };
  const fuel = cost(fd.get("fuel"));
  const helper = cost(fd.get("helper"));
  if (fuel == null || helper == null) return { error: "Tiền xăng hay người phụ chưa đúng. Gõ 80 là 80 ngàn." };
  const now = new Date().toISOString();
  if (own) {
    const amount = parseMoneyInput(String(fd.get("amount") ?? ""));
    if (fd.has("amount") && (amount == null || amount === "invalid" || amount <= 0)) return { error: "Bạn ghi tiền chở giúp mình nhé. Gõ 550 là 550 ngàn." };
    const { error } = await supabase
      .from("own_trips")
      .update({ fuel, helper, done_at: now, paid_at: paid ? now : null, ...(typeof amount === "number" ? { amount } : {}) })
      .eq("id", id)
      .eq("owner_id", userId);
    if (error) return { error: "Chưa lưu được. Bạn thử lại nhé." };
  } else {
    const { data: t } = await supabase.from("haul_trips").select("status").eq("id", id).eq("driver_id", userId).maybeSingle();
    if (!t) return { error: "Không tìm thấy chuyến này." };
    if (t.status === "booked") {
      const { data } = await supabase.rpc("finish_haul_trip", { p_trip: id });
      if (data !== "ok") return { error: "Chưa lưu được. Bạn thử lại nhé." };
      pushAfter();
    }
    const { error } = await supabase.from("haul_books").upsert({ trip_id: id, driver_id: userId, fuel, helper, paid_at: paid ? now : null }, { onConflict: "trip_id,driver_id" });
    if (error) return { error: "Chưa lưu được. Bạn thử lại nhé." };
  }
  refresh();
  redirect(`${own ? `/lich-cho/xong?rieng=${id}` : `/lich-cho/xong?chuyen=${id}`}&ghi=1`);
}

/** Chuyến chưa trả tiền: bấm "Đã nhận tiền". */
export async function markTripPaid(fd: FormData) {
  const { supabase, userId } = await client();
  const id = String(fd.get("id") ?? "");
  if (!isUuid(id)) return;
  const paid_at = new Date().toISOString();
  if (fd.get("kind") === "own") await supabase.from("own_trips").update({ paid_at }).eq("id", id).eq("owner_id", userId);
  else {
    const { data } = await supabase.from("haul_books").update({ paid_at }).eq("trip_id", id).eq("driver_id", userId).select("trip_id");
    if (!data?.length) await supabase.from("haul_books").insert({ trip_id: id, driver_id: userId, paid_at });
  }
  refresh();
}
