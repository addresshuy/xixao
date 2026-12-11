"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { SKILLS, todayVN } from "@/lib/constants";
import { readLatLng } from "@/lib/geo";

export type JobFormState = { error?: string } | null;

const text = (v: FormDataEntryValue | null, max = 200) =>
  typeof v === "string" ? v.trim().slice(0, max) || null : null;

export async function createJob(_prev: JobFormState, formData: FormData): Promise<JobFormState> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) redirect("/dang-nhap");

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, district, lat, lng")
    .eq("id", userId)
    .single();
  if (profile?.role !== "farmer") return { error: "Chỉ chủ ruộng mới đăng việc được." };

  const job_type = String(formData.get("job_type") ?? "");
  if (!SKILLS.some((s) => s.value === job_type)) return { error: "Bạn chọn loại việc giúp mình nhé." };

  const work_date = String(formData.get("work_date") ?? "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(work_date) || work_date < todayVN())
    return { error: "Ngày làm phải từ hôm nay trở đi." };

  const workers_needed = Number.parseInt(String(formData.get("workers_needed") ?? "1"), 10);
  if (!Number.isFinite(workers_needed) || workers_needed < 1 || workers_needed > 100)
    return { error: "Số người cần từ 1 đến 100." };

  const commune = text(formData.get("commune"), 80);
  if (!commune) return { error: "Bạn nhập xã nơi làm việc giúp mình nhé." };

  const { error } = await supabase.from("jobs").insert({
    owner_id: userId,
    job_type,
    work_date,
    workers_needed,
    commune,
    district: profile.district,
    ...(readLatLng(formData) ?? { lat: profile.lat, lng: profile.lng }),
    wage_note: text(formData.get("wage_note"), 100),
    note: text(formData.get("note"), 500),
  });
  if (error) return { error: "Chưa đăng được. Bạn thử lại nhé." };

  redirect("/viec-cua-toi?moi=1");
}
