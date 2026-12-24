import { Ico } from "@/components/ico";
import { AppNav } from "@/components/app-nav";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Loading } from "@/components/loading";
import { cropOf, daysBetween, STAGES, stagesReached } from "@/lib/crops";
import { formatDateVN, todayVN } from "@/lib/constants";
import { artStage, cropArt, hasCropArt } from "@/lib/crop-art";
import { cropPhoto, stagePhotos } from "@/lib/crop-photos";
import { formatMoneyShort, plotValue } from "@/lib/money";
import { findWorkersHref, formatArea, planOf, plotProgress, plotStage, PLOT_COLUMNS, relativeDay, type Plot } from "@/lib/plots";
import { getCurrentProfile } from "@/lib/supabase/server";
import { PlotCard } from "./plot-card";
import { PlotCarousel, type CarouselPlot } from "./plot-carousel";

/** Dữ liệu cho dải thửa cuộn ngang: cảnh vẽ, giai đoạn, việc sắp tới. */
function toCarousel(p: Plot, today: string): CarouselPlot {
  const crop = cropOf(p);
  const plan = planOf(p);
  const todo = plan.filter((t) => !t.done);
  const daysLeft = daysBetween(today, p.harvest_date);
  const progress = plotProgress(p);
  const stage = plotStage(p, today);
  const v = plotValue(p);
  const variety = p.variety && typeof p.variety === "object" && "name" in p.variety ? String((p.variety as { name: unknown }).name ?? "") || null : null;
  return {
    id: p.id,
    name: p.name,
    icon: crop.icon,
    cropLabel: crop.label,
    variety,
    area: formatArea(p),
    daysLeft,
    harvestDate: formatDateVN(p.harvest_date),
    progress,
    stage,
    value: v != null ? formatMoneyShort(v) : null,
    next: todo.slice(0, 3).map((t) => ({ title: t.title, when: relativeDay(t.date), late: daysBetween(today, t.date) < 0 })),
    // Chưa tới giai đoạn của việc đó thì chưa mời thuê người
    hireHref: todo[0] && stagesReached(plan, today).reached.includes(todo[0].stage) ? findWorkersHref(p, todo[0]) : null,
    photos: STAGES.map((s) => stagePhotos(p)[s.value] ?? null),
    photo: cropPhoto(p, artStage(stage)),
    art: hasCropArt(p.crop) ? cropArt(p.crop, artStage(stage), crop.label) : null,
  };
}

async function MyPlotsContent() {
  const { supabase, userId, profile } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  if (profile?.role !== "farmer") redirect("/trang-chu");

  const { data } = await supabase
    .from("plots")
    .select(PLOT_COLUMNS)
    .eq("owner_id", userId)
    .order("harvest_date", { ascending: true });
  const plots = (data ?? []) as Plot[];
  const growing = plots.filter((p) => p.status === "growing");
  const harvested = plots.filter((p) => p.status === "harvested");
  const today = todayVN();

  return (
    <div className="flex flex-col gap-5 pt-4">
      <div>
        <Link href="/cua-toi" className="back"><Ico e="←" /> Ruộng của tôi</Link>
        <h1 className="mt-2 text-3xl font-bold text-green-800">Ruộng của tôi</h1>
      </div>
      {growing.length > 0 ? (
        <PlotCarousel plots={growing.map((p) => toCarousel(p, today))} stages={STAGES.map((s) => ({ icon: s.icon, label: s.label }))} />
      ) : (
        <>
          <Link href="/ruong-cua-toi/them" className="btn-primary text-center">+ Thêm thửa ruộng / vườn</Link>
          <p className="rounded-2xl bg-white p-6 text-center text-stone-600">
            Bạn chưa thêm thửa nào. Thêm một thửa để app lên kế hoạch bón phân, phun thuốc và thu hoạch giúp bạn.
          </p>
        </>
      )}
      {harvested.length > 0 && (
        <>
          <h2 className="mt-2 text-xl font-bold">Đã thu hoạch</h2>
          {harvested.map((p) => <PlotCard key={p.id} plot={p} />)}
        </>
      )}
    </div>
  );
}

export default function MyPlotsPage() {
  return (
    <>
      <Suspense fallback={<Loading />}>
        <MyPlotsContent />
      </Suspense>
      <AppNav />
    </>
  );
}
