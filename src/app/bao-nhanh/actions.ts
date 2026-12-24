"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { ALERT_ERRORS, alertKind } from "@/lib/alerts";
import { findCrop } from "@/lib/crops";
import { parsePriceInput } from "@/lib/money";
import { findPest } from "@/lib/pests";
import { priceCrop } from "@/lib/prices";
import { pushAfter } from "@/lib/push-after";
import { createClient } from "@/lib/supabase/server";

export type AlertState = { error?: string } | null;

const MAX_PHOTO = 1024 * 1024;
const text = (v: FormDataEntryValue | null, max: number) => (typeof v === "string" ? v.trim().slice(0, max) || null : null);

/** "2,5" → 2.5; trống → null; sai → NaN */
function measureOf(v: FormDataEntryValue | null) {
  const s = typeof v === "string" ? v.trim().replace(",", ".") : "";
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) && n >= 0 && n <= 60 ? Math.round(n * 10) / 10 : Number.NaN;
}

async function client() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) redirect("/dang-nhap");
  return { supabase, userId };
}

/** Báo nhanh: 1 ảnh, 1 câu, vị trí lấy từ hồ sơ. Giá rớt còn ghi vào bảng giá tham khảo. */
export async function postAlert(_prev: AlertState, formData: FormData): Promise<AlertState> {
  const { supabase, userId } = await client();
  const kind = String(formData.get("kind") ?? "");
  if (!alertKind(kind)) return { error: "Bạn chọn chuyện gì đang xảy ra nhé." };
  const body = text(formData.get("body"), 300);
  const measure = kind === "man" ? measureOf(formData.get("measure")) : null;
  if (Number.isNaN(measure)) return { error: "Độ mặn chưa đúng. Ví dụ gõ 2,5 là 2,5 phần ngàn." };
  const trend = kind === "nuoc" && ["len", "xuong"].includes(String(formData.get("trend"))) ? String(formData.get("trend")) : null;
  if (kind === "nuoc" && !trend) return { error: "Bạn chọn nước lên hay nước xuống nhé." };
  const cropRaw = String(formData.get("crop") ?? "");
  const crop = kind === "sau" ? (findCrop(cropRaw) ? cropRaw : null) : kind === "gia" ? (priceCrop(cropRaw) ? cropRaw : null) : null;
  const pestRaw = String(formData.get("pest_key") ?? "");
  const pest = kind === "sau" && crop && findPest(crop, pestRaw) ? pestRaw : null;
  const priceRaw = kind === "gia" ? parsePriceInput(String(formData.get("price") ?? "")) : null;
  if (priceRaw === "invalid") return { error: "Giá chưa đúng. Gõ 4 là 4.000đ một ký." };
  const price = typeof priceRaw === "number" && priceRaw >= 100 ? priceRaw : null;
  if (!body && !trend && measure == null && !pest && !price) return { error: "Bạn nói hoặc gõ một câu cho bà con biết chuyện gì nhé." };

  let photo: string | null = null;
  const f = formData.get("photo");
  if (f && typeof f === "object" && "size" in f && f.size > 0 && f.size <= MAX_PHOTO && ["image/jpeg", "image/webp", "image/png"].includes(f.type)) {
    const path = `${userId}/bao-${crypto.randomUUID()}.jpg`;
    const { error } = await supabase.storage.from("posts").upload(path, f, { contentType: f.type, upsert: false });
    if (!error) photo = path;
  }

  const { data, error } = await supabase.rpc("post_alert", {
    p_kind: kind,
    p_body: body,
    p_photo: photo,
    p_measure: measure,
    p_crop: crop,
    p_pest: pest,
    p_price: price,
    p_trend: trend,
  });
  const res = data as { id?: string; merged?: boolean; error?: string } | null;
  if (error || !res?.id) return { error: ALERT_ERRORS[res?.error ?? ""] ?? "Chưa gửi được, bạn thử lại nhé." };
  // Giá rớt: cũng là một lần báo giá cho bảng giá tham khảo
  if (kind === "gia" && crop && price) await supabase.rpc("report_price", { p_crop: crop, p_price: price, p_variety: null });
  pushAfter();
  refresh();
  redirect(`/bao-nhanh/${res.id}?${res.merged ? "gop=1" : "moi=1"}`);
}

/** "Chỗ tôi cũng vậy" / "Chỗ tôi không thấy", kèm số đo độ mặn nếu có. */
export async function voteAlert(_prev: AlertState, formData: FormData): Promise<AlertState> {
  const { supabase } = await client();
  const id = String(formData.get("id") ?? "");
  if (!/^[0-9a-f-]{36}$/.test(id)) return { error: ALERT_ERRORS.bad };
  const measure = measureOf(formData.get("measure"));
  if (Number.isNaN(measure)) return { error: "Độ mặn chưa đúng. Ví dụ gõ 2,5 là 2,5 phần ngàn." };
  const { data, error } = await supabase.rpc("vote_alert", { p_id: id, p_yes: formData.get("yes") === "1", p_measure: measure });
  if (error) return { error: "Chưa gửi được, bạn thử lại nhé." };
  if (data !== "ok") return { error: ALERT_ERRORS[data as string] ?? "Chưa gửi được, bạn thử lại nhé." };
  pushAfter();
  refresh();
  return null;
}

/** Người báo gỡ tin của mình. */
export async function deleteAlert(formData: FormData) {
  const { supabase } = await client();
  const id = String(formData.get("id") ?? "");
  if (/^[0-9a-f-]{36}$/.test(id)) await supabase.from("alerts").delete().eq("id", id);
  refresh();
  redirect("/bao-nhanh");
}

/** Quản trị: ẩn / hiện tin sai. */
export async function hideAlert(formData: FormData) {
  const { supabase } = await client();
  const id = String(formData.get("id") ?? "");
  if (/^[0-9a-f-]{36}$/.test(id)) await supabase.rpc("admin_hide_alert", { p_id: id, p_hide: formData.get("hide") !== "0" });
  refresh();
}
