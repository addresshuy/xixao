import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Loading } from "@/components/loading";
import { daysBetween, findCrop } from "@/lib/crops";
import { formatDateVN, todayVN } from "@/lib/constants";
import { findWorkersHref, formatArea, planOf, plotProgress, PLOT_COLUMNS, relativeDay, type Plot } from "@/lib/plots";
import { getCurrentProfile } from "@/lib/supabase/server";
import { estimateKg } from "@/lib/money";
import { PriceCard } from "./price-card";
import { deletePlot, setPlotStatus, toggleTask, updateHarvest } from "../actions";

async function PlotDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, userId, profile } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  if (profile?.role !== "farmer") redirect("/trang-chu");
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();

  const { data } = await supabase.from("plots").select(PLOT_COLUMNS).eq("id", id).maybeSingle();
  if (!data) notFound();
  const plot = data as Plot;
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
            <input type="date" name="harvest_date" min={plot.start_date} defaultValue={plot.harvest_date} className="input flex-1" aria-label="Đổi ngày thu hoạch" />
            <button className="shrink-0 rounded-xl bg-stone-100 px-4 font-semibold">Đổi ngày</button>
          </form>
        )}
        {plot.note && <p className="mt-3 rounded-xl bg-stone-50 p-3">{plot.note}</p>}
      </section>

      <PriceCard
        id={plot.id}
        cropLabel={crop?.label ?? ""}
        pricePerKg={plot.price_per_kg}
        priceDate={plot.price_date}
        priceDateLabel={plot.price_date ? formatDateVN(plot.price_date).toLowerCase().replace(/^(\d)/, "ngày $1") : null}
        expectedKg={plot.expected_kg}
        estimatedKg={estimateKg(plot.crop, plot.area, plot.area_unit)}
      />

      <section>
        <h2 className="mb-1 text-xl font-bold">Kế hoạch mùa vụ</h2>
        <p className="mb-3 text-stone-600">Lịch tham khảo theo {crop?.label.toLowerCase()}, tuỳ giống và thời tiết.</p>
        <ol className="relative ml-3 border-l-4 border-stone-200">
          {plan.map((t) => {
            const n = daysBetween(today, t.date);
            const late = !t.done && n < 0;
            const soon = !t.done && n >= 0 && n <= 7;
            return (
              <li key={t.key} className="mb-4 ml-5">
                <span
                  className={`absolute -left-[14px] mt-1 flex h-6 w-6 items-center justify-center rounded-full border-4 border-stone-50 text-xs ${
                    t.done ? "bg-green-600 text-white" : late ? "bg-red-500" : soon ? "bg-amber-400" : "bg-stone-300"
                  }`}
                >
                  {t.done ? "✓" : ""}
                </span>
                <div className={`rounded-2xl bg-white p-3 shadow-sm ${t.done ? "opacity-60" : ""}`}>
                  <p className="text-stone-600">
                    {formatDateVN(t.date)} ·{" "}
                    <span className={late ? "font-semibold text-red-700" : soon ? "font-semibold text-amber-700" : ""}>
                      {relativeDay(t.date, t.done)}
                    </span>
                  </p>
                  <p className={`text-lg font-semibold ${t.done ? "line-through" : ""}`}>
                    {t.isHarvest ? "🧺 " : ""}
                    {t.title}
                  </p>
                  {growing && (
                    <div className="mt-2 flex gap-2">
                      <form action={toggleTask} className="flex-1">
                        <input type="hidden" name="id" value={plot.id} />
                        <input type="hidden" name="key" value={t.key} />
                        <button className={`w-full rounded-xl px-3 py-2 font-semibold ${t.done ? "bg-stone-100" : "bg-green-700 text-white"}`}>
                          {t.done ? "Bỏ đánh dấu" : "✓ Đã làm"}
                        </button>
                      </form>
                      {t.job && !t.done && (
                        <Link href={findWorkersHref(plot, t)} className="flex-1 rounded-xl bg-amber-100 px-3 py-2 text-center font-semibold text-amber-900">
                          👥 Tìm người
                        </Link>
                      )}
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      </section>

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
