import Link from "next/link";
import { FarmScene } from "@/components/farm-scene";
import { findCrop } from "@/lib/crops";
import { formatDateVN } from "@/lib/constants";
import { findWorkersHref, PLOT_COLUMNS, relativeDay, upcomingTasks, type Plot } from "@/lib/plots";
import type { createClient } from "@/lib/supabase/server";

type Supabase = Awaited<ReturnType<typeof createClient>>;

/** Trang chủ chủ ruộng: việc 14 ngày tới và thửa sắp thu hoạch. */
export async function FarmerOverview({ supabase, userId }: { supabase: Supabase; userId: string }) {
  const { data } = await supabase
    .from("plots")
    .select(PLOT_COLUMNS)
    .eq("owner_id", userId)
    .eq("status", "growing")
    .order("harvest_date", { ascending: true });
  const plots = (data ?? []) as Plot[];
  const tasks = upcomingTasks(plots, 14).slice(0, 6);
  const nextHarvest = plots[0];

  if (plots.length === 0) {
    return (
      <>
      <FarmScene plots={[]} />
      <Link href="/ruong-cua-toi/them" className="rounded-2xl border-2 border-dashed border-green-700 bg-white p-5 text-center">
        <p className="text-lg font-bold text-green-800">🌱 Thêm ruộng / vườn của bạn</p>
        <p className="mt-1 text-stone-600">App sẽ nhắc lịch bón phân, phun thuốc, thu hoạch và tìm người giúp bạn.</p>
      </Link>
      </>
    );
  }

  return (
    <section className="flex flex-col gap-3">
      <FarmScene plots={plots} />
      {nextHarvest && (
        <Link href={`/ruong-cua-toi/${nextHarvest.id}`} className="rounded-2xl bg-amber-50 p-4">
          <p className="text-amber-900">Sắp thu hoạch</p>
          <p className="text-xl font-bold">
            {findCrop(nextHarvest.crop)?.icon} {nextHarvest.name} · {formatDateVN(nextHarvest.harvest_date)}
          </p>
          <p className="font-semibold text-amber-800">{relativeDay(nextHarvest.harvest_date)}</p>
        </Link>
      )}
      <div className="rounded-2xl bg-white p-4 shadow-sm">
        <h2 className="text-xl font-bold">Việc 2 tuần tới</h2>
        {tasks.length === 0 ? (
          <p className="mt-2 text-stone-600">Không có việc gì cần làm trong 2 tuần tới.</p>
        ) : (
          <ul className="mt-2 divide-y divide-stone-100">
            {tasks.map(({ plot, task }) => {
              const label = relativeDay(task.date);
              const late = label.startsWith("Trễ");
              return (
                <li key={plot.id + task.key} className="flex items-center gap-3 py-3">
                  <span className="text-3xl">{findCrop(plot.crop)?.icon}</span>
                  <Link href={`/ruong-cua-toi/${plot.id}`} className="min-w-0 flex-1">
                    <p className="font-semibold leading-tight">{task.title}</p>
                    <p className="text-stone-600">
                      {plot.name} · <span className={late ? "font-semibold text-red-700" : ""}>{label}</span>
                    </p>
                  </Link>
                  {task.job && (
                    <Link href={findWorkersHref(plot, task)} className="shrink-0 rounded-xl bg-amber-100 px-3 py-2 font-semibold text-amber-900">
                      👥 Tìm người
                    </Link>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
