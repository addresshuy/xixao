"use server";

import { readForPerson } from "@/lib/help";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { todayVN } from "@/lib/constants";
import { readLatLng } from "@/lib/geo";
import { FREQUENCIES, marketCrop, OFFER_ERRORS, parseQtyInput, QUALITY } from "@/lib/market";
import { parsePriceInput } from "@/lib/money";
import { pushAfter } from "@/lib/push-after";
import { HARVEST_ERRORS } from "@/lib/market-crops";
import { createClient } from "@/lib/supabase/server";

export type FormState = { error?: string } | null;
export type OfferState = { msg: string; ok: boolean } | null;

const text = (v: FormDataEntryValue | null, max = 200) => (typeof v === "string" ? v.trim().slice(0, max) || null : null);
const isUuid = (v: string) => /^[0-9a-f-]{36}$/.test(v);
const isDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v);
const QUALITY_KEYS = new Set<string>(QUALITY.map((q) => q.value));
const MAX_PHOTO = 1024 * 1024;

async function me() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) redirect("/dang-nhap");
  const { data: profile } = await supabase
    .from("profiles")
    .select("role, district, commune, lat, lng, is_banned")
    .eq("id", userId)
    .single();
  return { supabase, userId, profile };
}

/** Loại hàng + tên hiện ra. "Loại khác" thì lấy tên người dùng gõ. */
function readCrop(formData: FormData) {
  const crop = String(formData.get("crop") ?? "");
  const c = marketCrop(crop);
  if (!c) return null;
  const label = c.value === "khac" ? text(formData.get("crop_other"), 60) : c.label;
  return label ? { crop: c.value, crop_label: label } : null;
}

function readPrice(v: FormDataEntryValue | null) {
  const p = parsePriceInput(String(v ?? ""));
  if (p === "invalid" || (p != null && (p < 100 || p > 10_000_000))) return "invalid" as const;
  return p;
}

/** Chủ ruộng đăng bán nông sản, kèm tối đa 3 ảnh (đã thu nhỏ trên máy). */
export async function createListing(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase, userId, profile } = await me();
  const helped = readForPerson(formData);
  if (!profile || (profile.role !== "farmer" && !helped)) return { error: "Chỉ chủ ruộng mới đăng bán được." };
  if (profile.is_banned) redirect("/bi-khoa");

  const crop = readCrop(formData);
  if (!crop) return { error: "Bạn chọn loại nông sản (hoặc gõ tên nếu là loại khác) nhé." };
  const qty = parseQtyInput(String(formData.get("quantity") ?? ""), formData.get("qty_unit") === "tan");
  if (qty == null || qty === "invalid") return { error: "Số lượng chưa đúng. Ví dụ gõ 500 (ký) hoặc chọn tấn rồi gõ 2." };
  const minOrder = parseQtyInput(String(formData.get("min_order") ?? ""), formData.get("min_order_unit") === "tan");
  if (minOrder === "invalid" || (minOrder != null && minOrder > qty)) return { error: "Số lượng mua ít nhất chưa đúng." };
  const price = readPrice(formData.get("price"));
  if (price === "invalid") return { error: "Giá chưa đúng. Ví dụ gõ 8 là 8.000đ một ký, để trống nếu muốn thương lượng." };

  const today = todayVN();
  const ready_from = String(formData.get("ready_from") ?? "");
  if (!isDate(ready_from) || ready_from < todayVN(-60)) return { error: "Ngày có hàng chưa đúng." };
  const toRaw = String(formData.get("ready_to") ?? "");
  const ready_to = isDate(toRaw) ? toRaw : null;
  if (ready_to && (ready_to < ready_from || ready_to < today)) return { error: "Ngày bán tới phải sau ngày có hàng." };

  const commune = text(formData.get("commune"), 80);
  if (!commune) return { error: "Bạn nhập xã nơi có hàng giúp mình nhé." };

  // Gắn thửa của mình (nếu có) để lấy vị trí thửa
  let plot_id: string | null = null;
  let pos = readLatLng(formData);
  const plotRaw = String(formData.get("plot_id") ?? "");
  if (!helped && isUuid(plotRaw)) {
    const { data: plot } = await supabase.from("plots").select("id, lat, lng").eq("id", plotRaw).eq("owner_id", userId).maybeSingle();
    if (plot) {
      plot_id = plot.id;
      if (!pos && plot.lat != null && plot.lng != null) pos = { lat: plot.lat, lng: plot.lng };
    }
  }

  // Ảnh: tải lên thư mục của mình trong bucket 'produce'
  const files = formData
    .getAll("photos")
    .filter((f): f is File => typeof f === "object" && f !== null && "size" in f && f.size > 0)
    .slice(0, 3);
  const photos: string[] = [];
  for (const f of files) {
    if (f.size > MAX_PHOTO || !["image/jpeg", "image/webp", "image/png"].includes(f.type)) continue;
    const path = `${userId}/${crypto.randomUUID()}.jpg`;
    const { error } = await supabase.storage.from("produce").upload(path, f, { contentType: f.type, upsert: false });
    if (!error) photos.push(path);
  }

  const { data: row, error } = await supabase
    .from("produce_listings")
    .insert({
      owner_id: userId,
      plot_id,
      ...crop,
      variety: text(formData.get("variety"), 60),
      quantity_kg: qty,
      min_order_kg: minOrder,
      price_per_kg: price,
      ready_from,
      ready_to,
      quality: formData.getAll("quality").map(String).filter((q) => QUALITY_KEYS.has(q)),
      note: text(formData.get("note"), 1000),
      photos,
      commune,
      district: profile.district,
      ...(pos ?? { lat: profile.lat, lng: profile.lng }),
      ...(helped ?? {}),
    })
    .select("id")
    .single();
  if (error || !row) {
    if (photos.length) await supabase.storage.from("produce").remove(photos);
    return { error: "Chưa đăng được. Bạn thử lại nhé." };
  }
  pushAfter();
  refresh();
  redirect(`/cho/${row.id}?moi=1`);
}

/** Thương lái đăng tin cần mua, có yêu cầu chất lượng và mua một lần hay lâu dài. */
export async function createRequest(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase, userId, profile } = await me();
  if (profile?.role !== "buyer") return { error: "Chỉ thương lái mới đăng tin cần mua được." };
  if (profile.is_banned) redirect("/bi-khoa");

  const crop = readCrop(formData);
  if (!crop) return { error: "Bạn chọn loại nông sản cần mua nhé." };
  const qty = parseQtyInput(String(formData.get("quantity") ?? ""), formData.get("qty_unit") === "tan");
  if (qty == null || qty === "invalid") return { error: "Số lượng chưa đúng. Ví dụ chọn tấn rồi gõ 5." };
  const price_min = readPrice(formData.get("price_min"));
  const price_max = readPrice(formData.get("price_max"));
  if (price_min === "invalid" || price_max === "invalid") return { error: "Giá chưa đúng. Ví dụ gõ 8 là 8.000đ một ký." };
  if (price_min != null && price_max != null && price_max < price_min) return { error: "Giá cao nhất phải lớn hơn giá thấp nhất." };

  const need_from = String(formData.get("need_from") ?? "");
  if (!isDate(need_from) || need_from < todayVN()) return { error: "Ngày cần hàng phải từ hôm nay trở đi." };
  const toRaw = String(formData.get("need_to") ?? "");
  const need_to = isDate(toRaw) ? toRaw : null;
  if (need_to && need_to < need_from) return { error: "Ngày mua tới phải sau ngày bắt đầu." };
  const freq = String(formData.get("frequency") ?? "mot_lan");
  const frequency = FREQUENCIES.some((f) => f.value === freq) ? freq : "mot_lan";
  const haul = String(formData.get("truck") ?? "");
  const radius = Number.parseInt(String(formData.get("radius_km") ?? "30"), 10);
  const radius_km = Number.isFinite(radius) ? Math.min(300, Math.max(1, radius)) : 30;

  const commune = text(formData.get("commune"), 80);
  if (!commune) return { error: "Bạn nhập xã / nơi thu mua giúp mình nhé." };

  const { data: row, error } = await supabase
    .from("buy_requests")
    .insert({
      buyer_id: userId,
      ...crop,
      variety: text(formData.get("variety"), 60),
      quantity_kg: qty,
      price_min,
      price_max,
      need_from,
      need_to,
      frequency,
      quality_req: formData.getAll("quality_req").map(String).filter((q) => QUALITY_KEYS.has(q)),
      quality_note: text(formData.get("quality_note"), 500),
      note: text(formData.get("note"), 1000),
      radius_km,
      truck: haul === "buyer" || haul === "farmer" ? haul : null,
      receive_place: text(formData.get("receive_place"), 120),
      receive_hours: text(formData.get("receive_hours"), 60),
      commune,
      district: profile.district,
      ...(readLatLng(formData) ?? { lat: profile.lat, lng: profile.lng }),
    })
    .select("id")
    .single();
  if (error || !row) return { error: "Chưa đăng được. Bạn thử lại nhé." };
  pushAfter();
  refresh();
  redirect(`/cho/can-mua/${row.id}?moi=1`);
}

/** Chủ tin đổi trạng thái: đã bán / mở bán lại; đã đủ hàng / cần mua tiếp. */
export async function setListingStatus(formData: FormData) {
  const { supabase, userId } = await me();
  const id = String(formData.get("id") ?? "");
  const status = String(formData.get("status") ?? "");
  if (!isUuid(id)) return;
  if (formData.get("kind") === "request") {
    if (!["open", "closed"].includes(status)) return;
    await supabase.from("buy_requests").update({ status, updated_at: new Date().toISOString() }).eq("id", id).eq("buyer_id", userId);
  } else {
    if (!["open", "sold"].includes(status)) return;
    await supabase.from("produce_listings").update({ status, updated_at: new Date().toISOString() }).eq("id", id).eq("owner_id", userId);
  }
  refresh();
}

function readOffer(formData: FormData) {
  const price = readPrice(formData.get("price"));
  const qty = parseQtyInput(String(formData.get("quantity") ?? ""), formData.get("qty_unit") === "tan");
  const date = String(formData.get("pickup_date") ?? "");
  if (price == null || price === "invalid") return { error: "Bạn gõ giá muốn chốt nhé. Ví dụ 8 là 8.000đ một ký." };
  if (qty == null || qty === "invalid") return { error: "Số lượng chưa đúng." };
  if (!isDate(date) || date < todayVN()) return { error: "Ngày phải từ hôm nay trở đi." };
  return { price, qty, date, terms: text(formData.get("terms"), 500) };
}

/** Thương lái hỏi mua (gửi giá) cho một tin bán. Gửi lại thì sửa đề nghị đang chờ. */
export async function makeOffer(_prev: OfferState, formData: FormData): Promise<OfferState> {
  const { supabase } = await me();
  const id = String(formData.get("listing_id") ?? "");
  if (!isUuid(id)) return null;
  const o = readOffer(formData);
  if ("error" in o) return { msg: o.error!, ok: false };
  const { data, error } = await supabase.rpc("make_offer", {
    p_listing: id, p_price: o.price, p_qty: o.qty, p_pickup: o.date, p_terms: o.terms ?? "",
  });
  if (error) return { msg: "Chưa gửi được. Bạn thử lại nhé.", ok: false };
  if (data !== "ok") return { msg: OFFER_ERRORS[data as string] ?? "Chưa gửi được.", ok: false };
  pushAfter();
  refresh();
  return { msg: "Đã gửi giá. Chủ ruộng đồng ý là app báo bạn ngay.", ok: true };
}

/** Chủ ruộng báo "Tôi có hàng" cho tin cần mua. */
export async function offerToRequest(_prev: OfferState, formData: FormData): Promise<OfferState> {
  const { supabase } = await me();
  const id = String(formData.get("request_id") ?? "");
  if (!isUuid(id)) return null;
  const o = readOffer(formData);
  if ("error" in o) return { msg: o.error!, ok: false };
  const { data, error } = await supabase.rpc("offer_to_request", {
    p_request: id, p_price: o.price, p_qty: o.qty, p_ready: o.date, p_terms: o.terms ?? "",
  });
  if (error) return { msg: "Chưa gửi được. Bạn thử lại nhé.", ok: false };
  if (data !== "ok") return { msg: OFFER_ERRORS[data as string] ?? "Chưa gửi được.", ok: false };
  pushAfter();
  refresh();
  return { msg: "Đã báo có hàng. Thương lái đồng ý là app báo bạn ngay.", ok: true };
}

/** Đồng ý / từ chối / rút / huỷ / đã giao xong: một nút, một hàm. */
export async function offerAction(formData: FormData) {
  const { supabase } = await me();
  const id = String(formData.get("offer_id") ?? "");
  const act = String(formData.get("act") ?? "");
  if (!isUuid(id)) return;
  if (act === "accept" || act === "decline") await supabase.rpc("respond_offer", { p_offer: id, p_accept: act === "accept" });
  else if (act === "cancel") await supabase.rpc("cancel_offer", { p_offer: id });
  else if (act === "done") await supabase.rpc("complete_offer", { p_offer: id });
  else return;
  pushAfter();
  refresh();
}

/** Chấm sao bên kia sau khi giao xong. */
export async function rateOffer(formData: FormData) {
  const { supabase, userId } = await me();
  const id = String(formData.get("offer_id") ?? "");
  const to = String(formData.get("to_id") ?? "");
  const stars = Number.parseInt(String(formData.get("stars") ?? ""), 10);
  if (!isUuid(id) || !isUuid(to) || !(stars >= 1 && stars <= 5)) return;
  const comment = text(formData.get("comment"), 200);
  const { data: existing } = await supabase
    .from("ratings")
    .select("id")
    .eq("offer_id", id)
    .eq("from_id", userId)
    .eq("to_id", to)
    .maybeSingle();
  if (existing) await supabase.from("ratings").update({ stars, comment }).eq("id", existing.id);
  else await supabase.from("ratings").insert({ offer_id: id, from_id: userId, to_id: to, stars, comment });
  refresh();
}

/** Thương lái theo dõi / bỏ theo dõi 1 loại (buy_crops): có tin bán mới loại này quanh họ thì được báo. */
export async function toggleFollow(formData: FormData) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) redirect("/dang-nhap");
  const crop = String(formData.get("crop") ?? "");
  if (!marketCrop(crop) || crop === "khac") return;
  const { data: p } = await supabase.from("profiles").select("role, buy_crops").eq("id", userId).maybeSingle();
  if (p?.role !== "buyer") return;
  const cur = (p.buy_crops ?? []) as string[];
  const next = cur.includes(crop) ? cur.filter((c) => c !== crop) : [...cur, crop].slice(0, 20);
  await supabase.from("profiles").update({ buy_crops: next }).eq("id", userId);
  refresh();
}

/** Thương lái hỏi giữ hàng 1 vườn sắp thu: báo chủ vườn. */
export async function askHarvest(_prev: OfferState, formData: FormData): Promise<OfferState> {
  const supabase = await createClient();
  const id = String(formData.get("plot") ?? "");
  if (!isUuid(id)) return { ok: false, msg: "Không tìm thấy vườn." };
  const { data, error } = await supabase.rpc("harvest_interest", { p_plot: id });
  if (error) return { ok: false, msg: "Chưa gửi được, bạn thử lại nhé." };
  if (data === "ok") {
    pushAfter();
    refresh();
    return { ok: true, msg: "Đã báo chủ vườn. Họ sẽ gọi lại cho bạn." };
  }
  return { ok: data === "already", msg: HARVEST_ERRORS[data as string] ?? "Chưa gửi được." };
}
