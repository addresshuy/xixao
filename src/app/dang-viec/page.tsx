import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Loading } from "@/components/loading";
import { getCurrentProfile } from "@/lib/supabase/server";
import { SKILLS, todayVN } from "@/lib/constants";
import { JobForm } from "./job-form";

type Prefill = { loai?: string; ngay?: string; so?: string; thua?: string };

async function NewJobContent({ searchParams }: { searchParams: Promise<Prefill> }) {
  const { supabase, userId, profile } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  if (profile?.role !== "farmer") redirect("/trang-chu");

  // Điền sẵn khi bấm "Tìm người" từ kế hoạch mùa vụ
  const q = await searchParams;
  const today = todayVN();
  const type = SKILLS.some((s) => s.value === q.loai) ? q.loai! : null;
  const date = q.ngay && /^\d{4}-\d{2}-\d{2}$/.test(q.ngay) && q.ngay >= today ? q.ngay : todayVN(1);
  const workers = Math.min(100, Math.max(1, Number.parseInt(q.so ?? "1", 10) || 1));
  let lat = profile.lat as number | null;
  let lng = profile.lng as number | null;
  let plotName: string | null = null;
  if (q.thua && /^[0-9a-f-]{36}$/.test(q.thua)) {
    const { data: plot } = await supabase.from("plots").select("name, lat, lng").eq("id", q.thua).maybeSingle();
    if (plot) {
      plotName = plot.name;
      if (plot.lat != null && plot.lng != null) ({ lat, lng } = plot);
    }
  }

  return (
    <div className="flex flex-col gap-6 pt-4">
      <div>
        <Link href="/trang-chu" className="text-green-800 underline">← Quay lại</Link>
        <h1 className="mt-2 text-3xl font-bold text-green-800">Đăng việc cần người</h1>
        {plotName && <p className="mt-1 text-stone-600">Cho thửa: <b>{plotName}</b></p>}
      </div>
      <JobForm
        defaultCommune={profile.commune ?? ""}
        defaultLat={lat}
        defaultLng={lng}
        defaultType={type}
        defaultDate={date}
        defaultWorkers={workers}
        today={today}
      />
    </div>
  );
}

export default function NewJobPage({ searchParams }: PageProps<"/dang-viec">) {
  return (
    <Suspense fallback={<Loading />}>
      <NewJobContent searchParams={searchParams as Promise<Prefill>} />
    </Suspense>
  );
}
