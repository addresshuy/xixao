"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { parsePriceInput } from "@/lib/money";
import { priceCrop, REPORT_ERRORS } from "@/lib/prices";
import { createClient } from "@/lib/supabase/server";

export type ReportState = { error?: string } | null;

/** Báo giá hôm nay: vị trí lấy từ hồ sơ trong report_price, cùng loại cùng ngày thì sửa giá. */
export async function reportPrice(_prev: ReportState, formData: FormData): Promise<ReportState> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims?.sub) redirect("/dang-nhap");
  const crop = String(formData.get("crop") ?? "");
  if (!priceCrop(crop)) return { error: REPORT_ERRORS.bad_crop };
  const price = parsePriceInput(String(formData.get("price") ?? ""));
  if (price == null || price === "invalid" || price < 100) return { error: REPORT_ERRORS.bad_price };
  const variety = String(formData.get("variety") ?? "").trim().slice(0, 60) || null;
  const { data: res, error } = await supabase.rpc("report_price", { p_crop: crop, p_price: price, p_variety: variety });
  if (error) return { error: "Chưa gửi được, bạn thử lại nhé." };
  if (res !== "ok") return { error: REPORT_ERRORS[res as string] ?? "Chưa gửi được, bạn thử lại nhé." };
  redirect(`/gia/${crop}?da-bao=1`);
}

/** Xoá giá mình đã báo. */
export async function deleteMyReport(formData: FormData) {
  const supabase = await createClient();
  const id = String(formData.get("id") ?? "");
  if (/^[0-9a-f-]{36}$/.test(id)) await supabase.from("price_reports").delete().eq("id", id);
  refresh();
}

/** Quản trị: ẩn / hiện tin báo giá sai. */
export async function hideReport(formData: FormData) {
  const supabase = await createClient();
  const id = String(formData.get("id") ?? "");
  if (/^[0-9a-f-]{36}$/.test(id)) await supabase.rpc("admin_hide_price", { p_id: id, p_hide: formData.get("hide") !== "0" });
  refresh();
}
