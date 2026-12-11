import Link from "next/link";
import { FarmScene } from "@/components/farm-scene";
import { findCrop } from "@/lib/crops";
import { formatDateVN } from "@/lib/constants";
import { findWorkersHref, PLOT_COLUMNS, relativeDay, upcomingTasks, type Plot } from "@/lib/plots";
import { formatMoneyShort, plotValue } from "@/lib/money";
import { WeatherCard } from "@/components/weather-card";
import { daysBetween } from "@/lib/crops";
import { todayVN } from "@/lib/constants";
import { planOf } from "@/lib/plots";
import { sumCosts } from "@/lib/costs";
import type { activeMood } from "@/lib/moods";
import type { createClient } from "@/lib/supabase/server";

type Supabase = Awaited<ReturnType<typeof createClient>>;

/** Trang chủ chủ ruộng: việc 14 ngày tới và thửa sắp thu hoạch. */
export async function FarmerOverview({
  supabase,
  userId,
  mood,
  lat,
  lng,
}: {
  supabase: Supabase;
  userId: string;
  mood: ReturnType<typeof activeMood>;
  lat: number | null;
  lng: number | null;
}) {
  const { data } = await supabase
    .from("plots")
    .select(PLOT_COLUMNS)
    .eq("owner_id", userId)
    .eq("status", "growing")
    .order("harvest_date", { ascending: true });
  const plots = (data ?? []) as Plot[];
  const { data: costRows } = plots.length
    ? await supabase.from("plot_costs").select("plot_id, kind, amount").in("plot_id", plots.map((p) => p.id))
    : { data: [] };
  const costs = (costRows ?? []) as { plot_id: string; kind: string; amount: number }[];
  const tasks = upcomingTasks(plots, 14).slice(0, 6);
  const nextHarvest = plots[0];

  if (plots.length === 0) {
    return (
      <>
      <FarmScene plots={[]} mood={mood} />
      <Link href="/ruong-cua-toi/them" className="rounded-2xl border-2 border-dashed border-green-700 bg-white p-5 text-center">
        <p className="text-lg font-bold text-green-800">🌱 Thêm ruộng / vườn của bạn</p>
        <p className="mt-1 text-stone-600">App sẽ nhắc lịch bón phân, phun thuốc, thu hoạch và tìm người giúp bạn.</p>
      </Link>
      </>
    );
  }

  return (
    <section className="flex flex-col gap-3">
      <FarmScene plots={plots} mood={mood} />
      <WeatherCard
        lat={lat}
        lng={lng}
        crops={plots.map((p) => p.crop)}
        sprayDays={plots.flatMap((p) => planOf(p).filter((t) => !t.done && t.job === "phun_thuoc").map((t) => daysBetween(todayVN(), t.date)))}
      />
      {(() => {
        const priced = plots.filter((p) => plotValue(p) != null);
        if (priced.length === 0)
          return (
            <Link href={`/ruong-cua-toi/${plots[0].id}`} className="rounded-2xl bg-white p-4 text-center shadow-sm">
              <p className="text-lg font-bold">💰 Mùa này thu được bao nhiêu?</p>
              <p className="text-stone-600">Nhập giá hôm nay cho từng thửa để app tính tổng tiền.</p>
            </Link>
          );
        const total = priced.reduce((s, p) => s + plotValue(p)!, 0);
        const spent = sumCosts(costs.filter((c) => priced.some((p) => p.id === c.plot_id))).cash;
        return (
          <div className="rounded-2xl bg-white p-4 shadow-sm">
            <p className="text-stone-600">💰 Tổng tiền dự kiến mùa này</p>
            <p className="text-3xl font-bold text-amber-800">{formatMoneyShort(total)}</p>
            {spent > 0 && (
              <p className="text-lg">
                Chi {formatMoneyShort(spent)} ·{" "}
                <b className={total - spent >= 0 ? "text-green-800" : "text-red-700"}>
                  {total - spent >= 0 ? "lời" : "lỗ"} {formatMoneyShort(Math.abs(total - spent))}
                </b>
              </p>
            )}
            <ul className="mt-2 divide-y divide-stone-100">
              {priced.map((p) => (
                <li key={p.id}>
                  <Link href={`/ruong-cua-toi/${p.id}`} className="flex items-center justify-between gap-2 py-2">
                    <span className="min-w-0 truncate">
                      {findCrop(p.crop)?.icon} {p.name}
                    </span>
                    <b className="shrink-0">{formatMoneyShort(plotValue(p)!)}</b>
                  </Link>
                </li>
              ))}
            </ul>
            {priced.length < plots.length && (
              <p className="mt-1 text-sm text-stone-600">Còn {plots.length - priced.length} thửa chưa nhập giá.</p>
            )}
          </div>
        );
      })()}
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
                  {(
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
