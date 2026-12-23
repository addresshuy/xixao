import { Ico } from "@/components/ico";
import { AppNav } from "@/components/app-nav";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Loading } from "@/components/loading";
import { todayVN } from "@/lib/constants";
import { daysBetween, OTHER_CROP, readCustomTasks, stageOf } from "@/lib/crops";
import { getCurrentProfile } from "@/lib/supabase/server";
import { PlotForm } from "./plot-form";

function toEdit(tasks: NonNullable<ReturnType<typeof readCustomTasks>>) {
  const last = tasks[tasks.length - 1];
  return tasks.map((t) => ({ ...t, stage: stageOf(t, t.key === last.key), on: true }));
}

async function NewPlotContent() {
  const { supabase, userId, profile } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  if (profile?.role !== "farmer") redirect("/trang-chu");
  // Cây tự thêm đã trồng trước đây: trồng lại thì dùng lại lịch việc cũ.
  const { data: olds } = await supabase
    .from("plots")
    .select("crop_name, crop_icon, custom_tasks, start_date, harvest_date")
    .eq("owner_id", userId)
    .eq("crop", OTHER_CROP)
    .not("custom_tasks", "is", null)
    .order("created_at", { ascending: false })
    .limit(30);
  const previous = new Map<string, { name: string; icon: string; days: number; tasks: ReturnType<typeof toEdit> }>();
  for (const o of olds ?? []) {
    const tasks = readCustomTasks(o.custom_tasks);
    const key = String(o.crop_name ?? "").toLowerCase();
    if (!tasks || !key || previous.has(key) || previous.size >= 6) continue;
    previous.set(key, { name: o.crop_name!, icon: o.crop_icon ?? "🌱", days: daysBetween(o.start_date, o.harvest_date), tasks: toEdit(tasks) });
  }
  return (
    <div className="flex flex-col gap-6 pt-4">
      <div>
        <Link href="/ruong-cua-toi" className="back"><Ico e="←" /> Ruộng của tôi</Link>
        <h1 className="mt-2 text-3xl font-bold text-green-800">Thêm thửa ruộng / vườn</h1>
      </div>
      <PlotForm today={todayVN()} defaultLat={profile.lat} defaultLng={profile.lng} previous={[...previous.values()]} />
    </div>
  );
}

export default function NewPlotPage() {
  return (
    <>
      <Suspense fallback={<Loading />}>
        <NewPlotContent />
      </Suspense>
      <AppNav />
    </>
  );
}
