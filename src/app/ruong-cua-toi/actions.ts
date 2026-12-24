"use server";

import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { addDays, buildPlan, cropOf, customCrop, daysBetween, findCrop, isCustomIcon, OTHER_CROP, readCustomTasks, STAGES } from "@/lib/crops";
import { todayVN } from "@/lib/constants";
import { readLatLng } from "@/lib/geo";
import { estimateKg, parseMoneyInput, parsePriceInput } from "@/lib/money";
import { findCostKind } from "@/lib/costs";
import { parseVarietyForm, type Variety, type VarietyErrors } from "@/lib/variety";

export type PlotFormState = { error?: string } | null;

async function requireFarmer() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) redirect("/dang-nhap");
  return { supabase, userId };
}

const isDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s);

function parseTasks(raw: FormDataEntryValue | null) {
  try {
    return readCustomTasks(JSON.parse(String(raw ?? "")));
  } catch {
    return null;
  }
}

export async function createPlot(_prev: PlotFormState, formData: FormData): Promise<PlotFormState> {
  const { supabase, userId } = await requireFarmer();
  const { data: profile } = await supabase.from("profiles").select("role, lat, lng").eq("id", userId).single();
  if (profile?.role !== "farmer") return { error: "Chỉ chủ ruộng mới thêm thửa được." };

  const cropValue = String(formData.get("crop") ?? "");
  let crop = findCrop(cropValue);
  let crop_name: string | null = null;
  let crop_icon: string | null = null;
  let custom_tasks: ReturnType<typeof readCustomTasks> = null;
  if (cropValue === OTHER_CROP) {
    crop_name = String(formData.get("crop_name") ?? "").replace(/\s+/g, " ").trim().slice(0, 40) || null;
    if (!crop_name) return { error: "Bạn gõ tên cây đang trồng giúp mình nhé." };
    const icon = String(formData.get("crop_icon") ?? "");
    crop_icon = isCustomIcon(icon) ? icon : "🌱";
    custom_tasks = parseTasks(formData.get("custom_tasks"));
  }
  if (!crop && cropValue !== OTHER_CROP) return { error: "Bạn chọn loại cây giúp mình nhé." };
  const start = String(formData.get("start_date") ?? "");
  const harvest = String(formData.get("harvest_date") ?? "");
  if (!crop) crop = customCrop(crop_name, crop_icon, isDate(start) && isDate(harvest) ? daysBetween(start, harvest) : 60, custom_tasks);
  const name = String(formData.get("name") ?? "").trim().slice(0, 60) || `${crop.label}`;
  if (!isDate(start)) return { error: `Bạn nhập ${crop.startLabel.toLowerCase()} giúp mình nhé.` };
  if (!isDate(harvest) || harvest < start) return { error: "Ngày thu hoạch phải sau ngày bắt đầu." };
  if (harvest > addDays(start, 400)) return { error: "Ngày thu hoạch xa quá, bạn kiểm tra lại nhé." };

  const areaRaw = String(formData.get("area") ?? "").replace(",", ".").trim();
  const area = areaRaw === "" ? null : Number(areaRaw);
  if (area != null && (!Number.isFinite(area) || area <= 0 || area > 100000))
    return { error: "Diện tích chưa đúng." };
  const unit = String(formData.get("area_unit") ?? "cong");
  if (!["cong", "ha", "m2"].includes(unit)) return { error: "Đơn vị diện tích chưa đúng." };

  // Sản lượng nông dân tự ghi (không bắt buộc); cây trong danh sách thì ước tính theo diện tích.
  const kgRaw = String(formData.get("kg") ?? "").replace(/\./g, "").replace(",", ".").trim();
  const kg = kgRaw === "" ? null : Number(kgRaw);
  if (kg != null && (!Number.isFinite(kg) || kg < 0 || kg > 1e8)) return { error: "Số ký dự kiến chưa đúng." };

  // Thêm thửa giữa mùa: coi như các việc đã qua ngày là đã làm, để không báo trễ hàng loạt.
  const today = todayVN();
  const done_tasks = buildPlan(crop, start, harvest, [])
    .filter((t) => t.date < today)
    .map((t) => t.key);

  const { data: plot, error } = await supabase
    .from("plots")
    .insert({
      owner_id: userId,
      name,
      crop: crop.value,
      crop_name,
      crop_icon,
      custom_tasks,
      area,
      area_unit: unit,
      start_date: start,
      harvest_date: harvest,
      done_tasks,
      expected_kg: kg ?? estimateKg(crop.value, area, unit as "cong" | "ha" | "m2"),
      note: String(formData.get("note") ?? "").trim().slice(0, 500) || null,
      ...(readLatLng(formData) ?? { lat: profile.lat, lng: profile.lng }),
    })
    .select("id")
    .single();
  if (error || !plot) return { error: "Chưa lưu được. Bạn thử lại nhé." };
  refresh();
  redirect(`/ruong-cua-toi/${plot.id}`);
}

/** Đánh dấu / bỏ đánh dấu một việc trong kế hoạch. */
export async function toggleTask(formData: FormData) {
  const { supabase, userId } = await requireFarmer();
  const id = String(formData.get("id") ?? "");
  const key = String(formData.get("key") ?? "");
  const { data: plot } = await supabase.from("plots").select("crop, crop_name, crop_icon, custom_tasks, done_tasks").eq("id", id).eq("owner_id", userId).single();
  const crop = plot && cropOf(plot);
  if (!crop || !crop.tasks.some((t) => t.key === key)) return;
  const done: string[] = plot.done_tasks ?? [];
  const next = done.includes(key) ? done.filter((k) => k !== key) : [...done, key];
  await supabase.from("plots").update({ done_tasks: next }).eq("id", id).eq("owner_id", userId);
  refresh();
}

export async function updateHarvest(formData: FormData) {
  const { supabase, userId } = await requireFarmer();
  const id = String(formData.get("id") ?? "");
  const harvest = String(formData.get("harvest_date") ?? "");
  if (!isDate(harvest)) return;
  // Ràng buộc harvest >= start nằm ở database.
  await supabase.from("plots").update({ harvest_date: harvest }).eq("id", id).eq("owner_id", userId);
  refresh();
}

export type PriceFormState = { error?: string; ok?: boolean } | null;

/** Giá bán hôm nay (ngàn đồng/kg) và sản lượng dự kiến (kg). */
export async function updatePrice(_prev: PriceFormState, formData: FormData): Promise<PriceFormState> {
  const { supabase, userId } = await requireFarmer();
  const id = String(formData.get("id") ?? "");
  const price = parsePriceInput(String(formData.get("price") ?? ""));
  if (price === "invalid") return { error: "Giá chưa đúng. Ví dụ: 10 (nghĩa là 10 ngàn một ký)." };
  const kgRaw = String(formData.get("kg") ?? "").replace(/\./g, "").replace(",", ".").trim();
  const kg = kgRaw === "" ? null : Number(kgRaw);
  if (kg != null && (!Number.isFinite(kg) || kg < 0 || kg > 1e8)) return { error: "Số ký chưa đúng." };
  const { error } = await supabase
    .from("plots")
    .update({ price_per_kg: price, price_date: price == null ? null : todayVN(), expected_kg: kg })
    .eq("id", id)
    .eq("owner_id", userId);
  if (error) return { error: "Chưa lưu được. Bạn thử lại nhé." };
  refresh();
  return { ok: true };
}

export type VarietyFormState = { error?: string; fields?: VarietyErrors; ok?: number } | null;

/** Giống cây: tên (bắt buộc), công ty, đặc điểm, món ngon, giá giống. */
export async function updateVariety(_prev: VarietyFormState, formData: FormData): Promise<VarietyFormState> {
  const { variety, errors } = parseVarietyForm(formData);
  if (errors) return { fields: errors };
  return writeVariety(String(formData.get("id") ?? ""), variety);
}

export async function removeVariety(_prev: VarietyFormState, formData: FormData): Promise<VarietyFormState> {
  return writeVariety(String(formData.get("id") ?? ""), null);
}

async function writeVariety(id: string, variety: Variety | null): Promise<VarietyFormState> {
  const { supabase, userId } = await requireFarmer();
  const { data, error } = await supabase.from("plots").update({ variety }).eq("id", id).eq("owner_id", userId).select("id");
  if (error || !data?.length) return { error: "Chưa lưu được. Bạn thử lại nhé." };
  refresh();
  return { ok: Date.now() };
}

export type CostFormState = { error?: string; ok?: number } | null;

/** Ghi một khoản chi. Công nhà: số ngày công × tiền 1 ngày công. */
export async function addCost(_prev: CostFormState, formData: FormData): Promise<CostFormState> {
  const { supabase, userId } = await requireFarmer();
  const plotId = String(formData.get("plot_id") ?? "");
  const kind = findCostKind(String(formData.get("kind") ?? ""));
  if (!kind) return { error: "Bạn chọn loại chi phí giúp mình nhé." };
  let amount: number | null | "invalid";
  if (kind.value === "cong_nha" && String(formData.get("days") ?? "").trim() !== "") {
    const days = Number(String(formData.get("days")).replace(",", "."));
    const perDay = parseMoneyInput(String(formData.get("per_day") ?? ""));
    if (!Number.isFinite(days) || days <= 0 || days > 1000) return { error: "Số ngày công chưa đúng." };
    if (typeof perDay !== "number") return { error: "Tiền 1 ngày công chưa đúng. Ví dụ: 300 (là 300 ngàn)." };
    amount = Math.round(days * perDay);
  } else {
    amount = parseMoneyInput(String(formData.get("amount") ?? ""));
  }
  if (amount == null || amount === "invalid" || amount <= 0) return { error: "Số tiền chưa đúng. Ví dụ: 500 (là 500 ngàn) hoặc 1,5tr." };
  const date = String(formData.get("spent_on") ?? "");
  const { error } = await supabase.from("plot_costs").insert({
    plot_id: plotId,
    owner_id: userId,
    kind: kind.value,
    amount,
    note: String(formData.get("note") ?? "").trim().slice(0, 120) || null,
    spent_on: isDate(date) ? date : todayVN(),
  });
  if (error) return { error: "Chưa lưu được. Bạn thử lại nhé." };
  refresh();
  return { ok: Date.now() };
}

export async function deleteCost(formData: FormData) {
  const { supabase, userId } = await requireFarmer();
  await supabase.from("plot_costs").delete().eq("id", String(formData.get("id") ?? "")).eq("owner_id", userId);
  refresh();
}

export async function setPlotStatus(formData: FormData) {
  const { supabase, userId } = await requireFarmer();
  const id = String(formData.get("id") ?? "");
  const status = String(formData.get("status") ?? "");
  if (status !== "growing" && status !== "harvested") return;
  await supabase.from("plots").update({ status }).eq("id", id).eq("owner_id", userId);
  refresh();
}

/** Bật / tắt cho thương lái thấy ngày thu dự kiến của thửa (chợ → Sắp thu). */
export async function setShareHarvest(formData: FormData) {
  const { supabase, userId } = await requireFarmer();
  const id = String(formData.get("id") ?? "");
  const on = formData.get("on") === "1";
  await supabase.from("plots").update({ share_harvest: on }).eq("id", id).eq("owner_id", userId);
  refresh();
}

export async function deletePlot(formData: FormData) {
  const { supabase, userId } = await requireFarmer();
  await supabase.from("plots").delete().eq("id", String(formData.get("id") ?? "")).eq("owner_id", userId);
  refresh();
  redirect("/ruong-cua-toi");
}

export type TasksFormState = { error?: string } | null;

/** Sửa lịch việc của một thửa (cây nào cũng được). Việc đã tích xong mà bị bỏ thì bỏ luôn dấu xong. */
export async function updateCustomTasks(_prev: TasksFormState, formData: FormData): Promise<TasksFormState> {
  const { supabase, userId } = await requireFarmer();
  const id = String(formData.get("id") ?? "");
  const { data: plot } = await supabase.from("plots").select("done_tasks").eq("id", id).eq("owner_id", userId).maybeSingle();
  if (!plot) return { error: "Không tìm thấy thửa này." };
  const tasks = parseTasks(formData.get("custom_tasks"));
  if (!tasks) return { error: "Bạn chọn ít nhất 1 việc nhé." };
  const keys = new Set(tasks.map((t) => t.key));
  const { error } = await supabase
    .from("plots")
    .update({ custom_tasks: tasks, done_tasks: (plot.done_tasks ?? []).filter((k: string) => keys.has(k)) })
    .eq("id", id)
    .eq("owner_id", userId);
  if (error) return { error: "Chưa lưu được. Bạn thử lại nhé." };
  // Quay lại đúng giai đoạn vừa sửa
  const stage = STAGES.find((s) => s.value === formData.get("gd"))?.value;
  refresh();
  redirect(`/ruong-cua-toi/${id}${stage ? `?gd=${stage}` : ""}#tien-do`);
}
