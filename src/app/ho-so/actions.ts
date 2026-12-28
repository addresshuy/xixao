"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { MACHINES, SKILLS, type Role } from "@/lib/constants";
import { readLatLng } from "@/lib/geo";
import { readSpecialties } from "@/lib/specialties";
import { MARKET_CROPS, PAY_TERMS } from "@/lib/market";

export type ProfileFormState = { error?: string } | null;

const text = (v: FormDataEntryValue | null, max = 200) =>
  typeof v === "string" ? v.trim().slice(0, max) || null : null;

const toInt = (v: FormDataEntryValue | null) => {
  const n = Number.parseInt(String(v ?? ""), 10);
  return Number.isFinite(n) && n >= 0 ? n : null;
};

export async function saveProfile(
  _prev: ProfileFormState,
  formData: FormData,
): Promise<ProfileFormState> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) redirect("/dang-nhap");

  const { data: current } = await supabase
    .from("profiles")
    .select("role, haul_vehicle, buy_truck, buy_kind")
    .eq("id", userId)
    .single();
  const role = current?.role as Role | null;
  if (!role) redirect("/chon-vai-tro");

  const full_name = text(formData.get("full_name"), 80);
  const commune = text(formData.get("commune"), 80);
  if (!full_name) return { error: "Bạn nhập tên giúp mình nhé." };
  if (!commune) return { error: "Bạn nhập xã đang ở giúp mình nhé." };

  const update: Record<string, unknown> = {
    full_name,
    commune,
    district: text(formData.get("district"), 80),
    bio: text(formData.get("bio"), 500),
    price_note: text(formData.get("price_note"), 100),
    updated_at: new Date().toISOString(),
  };
  const pos = readLatLng(formData);
  if (pos) Object.assign(update, pos);

  if (role === "worker") {
    const allowed = new Set<string>(SKILLS.map((s) => s.value));
    const skills = formData.getAll("skills").map(String).filter((s) => allowed.has(s));
    if (skills.length === 0) return { error: "Chọn ít nhất 1 việc bạn làm được." };
    update.skills = skills;
    const tools = formData.get("has_tools");
    update.has_tools = tools === "yes" ? true : tools === "no" ? false : null;
    const years = toInt(formData.get("experience_years"));
    if (years != null && years > 70) return { error: "Số năm kinh nghiệm chưa đúng, bạn xem lại nhé." };
    update.experience_years = years;
    update.specialties = readSpecialties(formData.getAll("specialties").map(String), text(formData.get("specialties_extra"), 300));
  }

  if (role === "service") {
    const allowed = new Set<string>(MACHINES.map((m) => m.value));
    const machines = formData.getAll("machine_types").map(String).filter((m) => allowed.has(m));
    if (machines.length === 0) return { error: "Chọn ít nhất 1 loại máy." };
    update.machine_types = machines;
    update.machine_count = toInt(formData.get("machine_count"));
    update.service_radius_km = toInt(formData.get("service_radius_km"));
  }

  if (role === "buyer") {
    const pick = (name: string, list: readonly { value: string }[]) => {
      const ok = new Set(list.map((x) => x.value));
      return [...new Set(formData.getAll(name).map(String).filter((v) => ok.has(v)))];
    };
    update.buy_crops = pick("buy_crops", MARKET_CROPS.filter((c) => c.value !== "khac"));
    update.pay_terms = pick("pay_terms", PAY_TERMS);
    const radius = toInt(formData.get("buy_radius_km"));
    update.buy_radius_km = radius ? Math.min(300, Math.max(1, radius)) : 30;
    update.license_no = text(formData.get("license_no"), 40);
    delete update.price_note;
  }
  if (role === "dealer") delete update.price_note;

  const { error } = await supabase.from("profiles").update(update).eq("id", userId);
  if (error) return { error: "Chưa lưu được. Bạn thử lại nhé." };

  refresh();
  if (role === "dealer") {
    const { data: shop } = await supabase.from("shops").select("owner_id").eq("owner_id", userId).maybeSingle();
    redirect(shop ? "/cua-hang" : "/cua-hang/thong-tin");
  }
  if (role === "hauler") redirect(current?.haul_vehicle ? "/xe-cho" : "/xe-cho/xe-cua-toi");
  if (role === "buyer" && !current?.buy_kind) redirect("/ho-so/noi-nhan");
  if (role === "buyer" && current?.buy_truck == null) redirect("/ho-so/xe-thu-mua");
  redirect(role === "buyer" ? "/cho" : "/trang-chu");
}
