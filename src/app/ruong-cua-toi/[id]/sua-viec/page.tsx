import { Ico } from "@/components/ico";
import { AppNav } from "@/components/app-nav";
import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Loading } from "@/components/loading";
import { cropOf, isCustom, stageOf } from "@/lib/crops";
import { PLOT_COLUMNS, type Plot } from "@/lib/plots";
import { getCurrentProfile } from "@/lib/supabase/server";
import { EditTasksForm } from "./edit-form";

async function EditTasks({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, userId, profile } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  if (profile?.role !== "farmer") redirect("/trang-chu");
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { data } = await supabase.from("plots").select(PLOT_COLUMNS).eq("id", id).maybeSingle();
  if (!data) notFound();
  const plot = data as Plot;
  const crop = cropOf(plot);
  if (!isCustom(crop)) redirect(`/ruong-cua-toi/${id}#tien-do`);
  const last = crop.tasks[crop.tasks.length - 1];
  const tasks = crop.tasks.map((t) => ({ ...t, stage: stageOf(t, t.key === last.key), on: true }));
  return (
    <div className="flex flex-col gap-4 pt-4">
      <div>
        <Link href={`/ruong-cua-toi/${id}`} className="back"><Ico e="←" /> {plot.name}</Link>
        <h1 className="mt-2 text-3xl font-bold text-green-800">
          <Ico e={crop.icon} /> Việc cho {crop.label.toLowerCase()}
        </h1>
        <p className="text-stone-600">Bỏ việc không làm, chỉnh số người, thêm việc của bạn.</p>
      </div>
      <EditTasksForm plotId={id} initial={tasks} />
    </div>
  );
}

export default function EditTasksPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <>
      <Suspense fallback={<Loading />}>
        <EditTasks params={params} />
      </Suspense>
      <AppNav />
    </>
  );
}
