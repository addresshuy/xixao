"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { pushAfter } from "@/lib/push-after";
import { SKILLS, todayVN } from "@/lib/constants";
import { readLatLng } from "@/lib/geo";
import { isWageUnit, parseWageInput } from "@/lib/wage";
import { buildPlan, cropOf } from "@/lib/crops";
import { isPayKind } from "@/lib/xom";
import { buildJobNote } from "@/lib/job-note";
import { readForPerson } from "@/lib/help";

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
    .select("role, district, lat, lng, hamlet_id")
    .eq("id", userId)
    .single();
  const helped = readForPerson(formData);
  if (!profile || (profile.role !== "farmer" && !helped)) return { error: "Chỉ chủ ruộng mới đăng việc được." };

  const job_type = String(formData.get("job_type") ?? "");
  if (!SKILLS.some((s) => s.value === job_type)) return { error: "Bạn chọn loại việc giúp mình nhé." };

  const work_date = String(formData.get("work_date") ?? "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(work_date) || work_date < todayVN())
    return { error: "Ngày làm phải từ hôm nay trở đi." };

  const workers_needed = Number.parseInt(String(formData.get("workers_needed") ?? "1"), 10);
  if (!Number.isFinite(workers_needed) || workers_needed < 1 || workers_needed > 100)
    return { error: "Số người cần từ 1 đến 100." };

  const payRaw = String(formData.get("pay_kind") ?? "tien");
  const pay_kind = isPayKind(payRaw) ? payRaw : "tien";
  if (pay_kind !== "tien" && !profile.hamlet_id) return { error: "Bạn chọn ấp nhà mình trước rồi mới đăng việc đổi công được." };
  const wageRaw0 = parseWageInput(String(formData.get("wage_amount") ?? ""));
  const wageRaw = pay_kind === "doi_cong" ? null : wageRaw0;
  if (wageRaw === "invalid") return { error: "Tiền công chưa đúng. Ví dụ gõ 350 là 350.000đ." };
  const unitRaw = String(formData.get("wage_unit") ?? "ngay");
  const wage_unit = wageRaw == null ? null : isWageUnit(unitRaw) ? unitRaw : "ngay";

  const commune = text(formData.get("commune"), 80);
  if (!commune) return { error: "Bạn nhập xã nơi làm việc giúp mình nhé." };

  // Tin gắn với thửa: kiểm tra thửa là của mình, lọc các việc hợp lệ, ghi danh sách việc vào ghi chú
  let plot_id: string | null = null;
  let task_keys: string[] = [];
  let note = text(formData.get("note"), 500);
  const plotRaw = String(formData.get("plot_id") ?? "");
  if (!helped && /^[0-9a-f-]{36}$/.test(plotRaw)) {
    const { data: plot } = await supabase
      .from("plots")
      .select("id, crop, crop_name, crop_icon, custom_tasks, start_date, harvest_date, done_tasks")
      .eq("id", plotRaw)
      .eq("owner_id", userId)
      .maybeSingle();
    const crop = plot && cropOf(plot);
    if (plot && crop) {
      plot_id = plot.id;
      const keys = formData.getAll("task_keys").map(String);
      const chosen = buildPlan(crop, plot.start_date, plot.harvest_date, []).filter((t) => keys.includes(t.key));
      task_keys = chosen.map((t) => t.key);
      if (chosen.length) note = buildJobNote(chosen.map((t) => t.title), note);
    }
  }

  const { error } = await supabase.from("jobs").insert({
    owner_id: userId,
    job_type,
    work_date,
    workers_needed,
    commune,
    district: profile.district,
    ...(readLatLng(formData) ?? { lat: profile.lat, lng: profile.lng }),
    wage_amount: wageRaw,
    wage_unit,
    wage_note: pay_kind === "doi_cong" ? null : text(formData.get("wage_note"), 100),
    pay_kind,
    note,
    plot_id,
    task_keys,
    ...(helped ?? {}),
  });
  if (error) return { error: "Chưa đăng được. Bạn thử lại nhé." };

  pushAfter();
  refresh();
  redirect("/viec-cua-toi?moi=1");
}
