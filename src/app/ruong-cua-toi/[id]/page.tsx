import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Loading } from "@/components/loading";
import { daysBetween, findCrop } from "@/lib/crops";
import { formatDateVN, todayVN } from "@/lib/constants";
import { formatArea, planOf, plotProgress, PLOT_COLUMNS, relativeDay, type Plot } from "@/lib/plots";
import { getCurrentProfile } from "@/lib/supabase/server";
import { estimateKg } from "@/lib/money";
import { PriceCard } from "./price-card";
import { TaskList } from "./task-list";
import { VarietyCard } from "./variety-card";
import { CostCard } from "./cost-card";
import { COST_COLUMNS, type Cost } from "@/lib/costs";
import { plotValue } from "@/lib/money";
import { WeatherCard } from "@/components/weather-card";
import { readVariety } from "@/lib/variety";
import { deletePlot, setPlotStatus, updateHarvest } from "../actions";

async function PlotDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, userId, profile } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  if (profile?.role !== "farmer") redirect("/trang-chu");
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();

  const { data } = await supabase.from("plots").select(PLOT_COLUMNS).eq("id", id).maybeSingle();
  if (!data) notFound();
  const plot = data as Plot;
  const { data: costRows } = await supabase.from("plot_costs").select(COST_COLUMNS).eq("plot_id", plot.id).order("spent_on", { ascending: false });
  const costs = (costRows ?? []) as Cost[];
  const crop = findCrop(plot.crop);
  const plan = planOf(plot);
  const today = todayVN();
  const doneCount = plan.filter((t) => t.done).length;
  const growing = plot.status === "growing";

  return (
    <div className="flex flex-col gap-5 pt-4">
      <div>
        <Link href="/ruong-cua-toi" className="text-green-800 underline">← Ruộng của tôi</Link>
        <h1 className="mt-2 text-3xl font-bold text-green-800">
          {crop?.icon} {plot.name}
        </h1>
        <p className="text-stone-600">
          {crop?.label}
          {formatArea(plot) ? ` · ${formatArea(plot)}` : ""} · {crop?.startLabel} {formatDateVN(plot.start_date)}
        </p>
      </div>

      <section className="rounded-2xl bg-white p-4 shadow-sm">
        <p className="text-lg">
          🧺 Dự kiến thu hoạch <b>{formatDateVN(plot.harvest_date)}</b>
          {growing && <b className="text-green-800"> · {relativeDay(plot.harvest_date)}</b>}
        </p>
        <div className="mt-2 h-3 overflow-hidden rounded-full bg-stone-200">
          <div className="h-full rounded-full bg-green-600" style={{ width: `${plotProgress(plot)}%` }} />
        </div>
        <p className="mt-1 text-stone-600">Đã làm {doneCount}/{plan.length} việc trong kế hoạch</p>
        {growing && (
          <form action={updateHarvest} className="mt-3 flex gap-2">
            <input type="hidden" name="id" value={plot.id} />
            <input type="date" name="harvest_date" min={plot.start_date} defaultValue={plot.harvest_date} className="input min-w-0 flex-1" aria-label="Đổi ngày thu hoạch" />
            <button className="shrink-0 rounded-xl bg-stone-100 px-4 font-semibold">Đổi ngày</button>
          </form>
        )}
        {plot.note && <p className="mt-3 rounded-xl bg-stone-50 p-3">{plot.note}</p>}
      </section>

      {crop && growing && (
        <WeatherCard lat={plot.lat} lng={plot.lng} crops={[plot.crop]} sprayDays={plan.filter((t) => !t.done && t.job === "phun_thuoc").map((t) => daysBetween(today, t.date))} />
      )}
      <PriceCard
        id={plot.id}
        cropLabel={crop?.label ?? ""}
        pricePerKg={plot.price_per_kg}
        priceDateLabel={plot.price_date ? formatDateVN(plot.price_date).toLowerCase().replace(/^(\d)/, "ngày $1") : null}
        expectedKg={plot.expected_kg}
        estimatedKg={estimateKg(plot.crop, plot.area, plot.area_unit)}
      />

      <CostCard
        plotId={plot.id}
        costs={costs}
        revenue={plotValue(plot)}
        today={today}
        seedHint={readVariety(plot.variety)?.seed_price ? String((readVariety(plot.variety)!.seed_price as number) / 1000) : null}
      />
      {crop && <VarietyCard plotId={plot.id} crop={crop} variety={readVariety(plot.variety)} />}

      <TaskList
        plotId={plot.id}
        editable={growing}
        rows={plan.map((t) => {
          const n = daysBetween(today, t.date);
          return {
            key: t.key,
            title: t.title,
            dateLabel: formatDateVN(t.date),
            relLabel: relativeDay(t.date, t.done),
            done: t.done,
            late: !t.done && n < 0,
            soon: !t.done && n >= 0 && n <= 7,
            isHarvest: t.isHarvest,
          };
        })}
      />
      <p className="-mt-2 text-sm text-stone-600">Lịch tham khảo theo {crop?.label.toLowerCase()}, tuỳ giống và thời tiết.</p>

      <div className="flex flex-col gap-3">
        <form action={setPlotStatus}>
          <input type="hidden" name="id" value={plot.id} />
          <input type="hidden" name="status" value={growing ? "harvested" : "growing"} />
          <button className="btn-primary">{growing ? "🧺 Đã thu hoạch xong" : "Mở lại mùa vụ"}</button>
        </form>
        <details className="text-center">
          <summary className="cursor-pointer py-3 text-red-700 underline">Xoá thửa này</summary>
          <form action={deletePlot} className="mt-2 rounded-2xl bg-red-50 p-4">
            <input type="hidden" name="id" value={plot.id} />
            <p className="mb-3 text-red-900">Xoá thửa và toàn bộ kế hoạch? Không khôi phục được.</p>
            <button className="w-full rounded-xl bg-red-700 px-4 py-3 font-semibold text-white">Xoá luôn</button>
          </form>
        </details>
      </div>
    </div>
  );
}

export default function PlotPage({ params }: PageProps<"/ruong-cua-toi/[id]">) {
  return (
    <Suspense fallback={<Loading />}>
      <PlotDetail params={params} />
    </Suspense>
  );
}
