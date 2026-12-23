import { Ico } from "@/components/ico";
import Link from "next/link";
import { cropOf } from "@/lib/crops";
import { formatDateVN } from "@/lib/constants";
import { formatMoneyShort, plotValue } from "@/lib/money";
import { formatArea, planOf, plotProgress, relativeDay, type Plot } from "@/lib/plots";

export function PlotCard({ plot }: { plot: Plot }) {
  const crop = cropOf(plot);
  const pct = plotProgress(plot);
  const next = planOf(plot).find((t) => !t.done);
  const harvested = plot.status === "harvested";
  return (
    <Link href={`/ruong-cua-toi/${plot.id}`} className="block rounded-2xl bg-white p-4 border border-stone-200 active:bg-stone-50">
      <div className="flex items-start justify-between gap-2">
        <h3 className="text-xl font-bold">
          <Ico e={crop?.icon} /> {plot.name}
        </h3>
        {formatArea(plot) && <span className="shrink-0 text-stone-600">{formatArea(plot)}</span>}
      </div>
      {harvested ? (
        <p className="mt-1 text-stone-600"><Ico e="✅" /> Đã thu hoạch</p>
      ) : (
        <>
          <p className="mt-1">
            <Ico e="🧺" /> Thu hoạch {formatDateVN(plot.harvest_date)},{" "}
            <b className="whitespace-nowrap text-green-800">{relativeDay(plot.harvest_date)}</b>
          </p>
          <div className="mt-2 h-3 overflow-hidden rounded-full bg-stone-200" aria-label={`Đã qua ${pct}% mùa vụ`}>
            <div className="h-full rounded-full bg-green-600" style={{ width: `${pct}%` }} />
          </div>
          {plotValue(plot) != null && (
            <p className="mt-2 font-semibold text-amber-800">
              <Ico e="💰" /> Dự kiến {formatMoneyShort(plotValue(plot)!)}, giá {String(plot.price_per_kg! / 1000).replace(".", ",")} ngàn một ký
            </p>
          )}
          {next && (
            <p className="mt-2 text-stone-700">
              Việc tiếp theo: <b>{next.title}</b>, {relativeDay(next.date)}
            </p>
          )}
        </>
      )}
    </Link>
  );
}
