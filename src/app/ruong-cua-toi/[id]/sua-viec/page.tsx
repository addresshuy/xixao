import { Ico } from "@/components/ico";
import { AppNav } from "@/components/app-nav";
import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Loading } from "@/components/loading";
import { cropOf, daysBetween, STAGES } from "@/lib/crops";
import { PLOT_COLUMNS, planOf, type Plot } from "@/lib/plots";
import { getCurrentProfile } from "@/lib/supabase/server";
import { EditTasksForm } from "./edit-form";

async function EditTasks({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ gd?: string }> }) {
  const { id } = await params;
  const { gd } = await searchParams;
  const { supabase, userId, profile } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  if (profile?.role !== "farmer") redirect("/trang-chu");
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { data } = await supabase.from("plots").select(PLOT_COLUMNS).eq("id", id).maybeSingle();
  if (!data) notFound();
  const plot = data as Plot;
  const crop = cropOf(plot);
  const stage = STAGES.find((s) => s.value === gd)?.value;
  // Ngày của từng việc theo lịch thật của thửa (việc thu hoạch theo ngày thu hoạch đã chỉnh)
  const tasks = planOf(plot).map((t) => ({ key: t.key, title: t.title, job: t.job, workers: t.workers, stage: t.stage, day: daysBetween(plot.start_date, t.date), on: true }));
  return (
    <div className="flex flex-col gap-4 pt-4">
      <div>
        <Link href={`/ruong-cua-toi/${id}`} className="back"><Ico e="←" /> {plot.name}</Link>
        <h1 className="mt-2 text-3xl font-bold text-green-800">
          <Ico e={crop.icon} /> Việc cho {crop.label.toLowerCase()}
        </h1>
        <p className="text-stone-600">Chạm vào tên việc để sửa tên và ngày. Việc nào không làm thì chạm ô xanh để bỏ.</p>
      </div>
      <EditTasksForm plotId={id} start={plot.start_date} stage={stage} initial={tasks} />
    </div>
  );
}

export default function EditTasksPage({ params, searchParams }: PageProps<"/ruong-cua-toi/[id]/sua-viec">) {
  return (
    <>
      <Suspense fallback={<Loading />}>
        <EditTasks params={params} searchParams={searchParams} />
      </Suspense>
      <AppNav />
    </>
  );
}
