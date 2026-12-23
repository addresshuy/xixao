import { Ico } from "@/components/ico";
import { AppNav } from "@/components/app-nav";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Loading } from "@/components/loading";
import { getCurrentProfile } from "@/lib/supabase/server";
import { SKILLS, todayVN } from "@/lib/constants";
import { JobForm } from "./job-form";
import { jobFromTasks, planOf, PLOT_COLUMNS, type Plot } from "@/lib/plots";
import { formatDateVN } from "@/lib/constants";
import { loadHamlet } from "@/lib/xom";
import { loadForPerson } from "@/lib/help";

type Prefill = { loai?: string; ngay?: string; so?: string; thua?: string; viec?: string; tra?: string; cho?: string };

async function NewJobContent({ searchParams }: { searchParams: Promise<Prefill> }) {
  const { supabase, userId, profile } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  // Điền sẵn khi bấm "Tìm người" từ kế hoạch mùa vụ
  const q = await searchParams;
  // Đăng giúp cô chú (?cho=id): ai cũng đăng giùm được, không chỉ chủ ruộng
  const helped = await loadForPerson(supabase, q.cho);
  if (profile?.role !== "farmer" && !helped) redirect("/trang-chu");
  const today = todayVN();
  let type = SKILLS.some((s) => s.value === q.loai) ? q.loai! : null;
  let date = q.ngay && /^\d{4}-\d{2}-\d{2}$/.test(q.ngay) && q.ngay >= today ? q.ngay : todayVN(1);
  let workers = Math.min(100, Math.max(1, Number.parseInt(q.so ?? "1", 10) || 1));
  let tasks: { key: string; title: string; dateLabel: string }[] = [];
  let plotId: string | null = null;
  let lat = (helped?.lat ?? profile.lat) as number | null;
  let lng = (helped?.lng ?? profile.lng) as number | null;
  let plotName: string | null = null;
  if (!helped && q.thua && /^[0-9a-f-]{36}$/.test(q.thua)) {
    const { data } = await supabase.from("plots").select(PLOT_COLUMNS).eq("id", q.thua).maybeSingle();
    const plot = data as Plot | null;
    if (plot) {
      plotName = plot.name;
      plotId = plot.id;
      if (plot.lat != null && plot.lng != null) ({ lat, lng } = plot);
      // Các việc đã chọn từ danh sách việc của thửa (1 người làm nhiều việc)
      const keys = (q.viec ?? "").split(",").filter(Boolean);
      const chosen = planOf(plot).filter((t) => keys.includes(t.key) && !t.done);
      if (chosen.length) {
        ({ type, date, workers } = jobFromTasks(chosen, today));
        tasks = chosen.map((t) => ({ key: t.key, title: t.title, dateLabel: formatDateVN(t.date) }));
      }
    }
  }

  // Nhớ tin lần trước: loại việc và tiền công, cho lần sau đăng nhanh hơn
  const { data: last } = await supabase
    .from("jobs")
    .select("job_type, wage_amount")
    .eq("owner_id", userId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!type && last && !tasks.length) type = last.job_type;
  const hamlet = await loadHamlet(supabase, profile.hamlet_id);
  const lastWage = last?.wage_amount ? Math.round(last.wage_amount / 1000) : null;

  return (
    <div className="flex flex-col gap-6 pt-4">
      <div>
        <Link href="/trang-chu" className="back"><Ico e="←" /> Quay lại</Link>
        <h1 className="mt-2 text-3xl font-extrabold text-brand">Tìm người làm</h1>
        {plotName && <p className="mt-1 text-stone-600">Cho thửa: <b>{plotName}</b></p>}
      </div>
      <JobForm
        defaultCommune={helped?.commune ?? profile.commune ?? ""}
        defaultLat={lat}
        defaultLng={lng}
        defaultType={type}
        defaultDate={date}
        defaultWorkers={workers}
        defaultWage={lastWage}
        today={today}
        plotId={plotId}
        tasks={tasks}
        hamletName={hamlet?.name ?? null}
        defaultPay={q.tra === "doi-cong" ? "doi_cong" : "tien"}
        forPerson={helped ? { id: helped.id, name: helped.full_name, phone: helped.phone } : null}
      />
    </div>
  );
}

export default function NewJobPage({ searchParams }: PageProps<"/dang-viec">) {
  return (
    <>
      <Suspense fallback={<Loading />}>
        <NewJobContent searchParams={searchParams as Promise<Prefill>} />
      </Suspense>
      <AppNav />
    </>
  );
}
