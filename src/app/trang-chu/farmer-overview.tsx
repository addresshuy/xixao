import Link from "next/link";
import { FarmScene } from "@/components/farm-scene";
import { TileSheet } from "@/components/tile-sheet";
import { WeatherTile } from "@/components/weather-card";
import { daysBetween, findCrop } from "@/lib/crops";
import { formatDateVN, todayVN } from "@/lib/constants";
import { sumCosts } from "@/lib/costs";
import { formatMoneyShort, plotValue } from "@/lib/money";
import type { activeMood } from "@/lib/moods";
import { findWorkersHref, planOf, PLOT_COLUMNS, relativeDay, upcomingTasks, type Plot } from "@/lib/plots";
import type { createClient } from "@/lib/supabase/server";
import { CheckButton } from "../ruong-cua-toi/[id]/task-list";
import { MoodCard } from "./mood-card";

type Supabase = Awaited<ReturnType<typeof createClient>>;

/** Trang chủ chủ ruộng: cảnh nông trại, ô icon (thời tiết, thu, chi, lời...), việc cần làm. */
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
  const today = todayVN();
  const tasks = upcomingTasks(plots, 14).slice(0, 5);
  const nextHarvest = plots[0];

  const moodTile = (
    <TileSheet variant="nav" icon={mood?.icon ?? "🙂"} label="Trạng thái" value={mood?.label ?? "Hôm nay?"} tone="bg-sky-50" title="Trạng thái của bạn">
      <MoodCard mood={mood} />
    </TileSheet>
  );
  // Thanh dính đầu trang: thời tiết, trạng thái, thu, chi luôn trong tầm tay
  const navBar = (children: React.ReactNode) => (
    <nav aria-label="Thời tiết, trạng thái, thu chi" className="sticky top-0 z-20 -mx-5 grid grid-cols-4 gap-1.5 border-b border-stone-200 bg-stone-50/95 px-3 py-2 backdrop-blur">
      {children}
    </nav>
  );

  if (plots.length === 0) {
    return (
      <>
        {navBar(
          <>
            <WeatherTile variant="nav" lat={lat} lng={lng} crops={[]} sprayDays={[]} />
            {moodTile}
          </>,
        )}
        <FarmScene plots={[]} mood={mood} />
        <Link href="/ruong-cua-toi/them" className="rounded-2xl border-2 border-dashed border-green-700 bg-white p-5 text-center">
          <p className="text-lg font-bold text-green-800">🌱 Thêm ruộng / vườn của bạn</p>
          <p className="mt-1 text-stone-600">App sẽ nhắc lịch bón phân, phun thuốc, thu hoạch và tìm người giúp bạn.</p>
        </Link>
      </>
    );
  }

  const priced = plots.filter((p) => plotValue(p) != null);
  const revenue = priced.reduce((s, p) => s + plotValue(p)!, 0);
  const spentAll = sumCosts(costs);
  const spentPriced = sumCosts(costs.filter((c) => priced.some((p) => p.id === c.plot_id))).cash;
  const profit = priced.length ? revenue - spentPriced : null;
  const costOf = (id: string) => sumCosts(costs.filter((c) => c.plot_id === id));

  const plotList = (render: (p: Plot) => React.ReactNode) => (
    <ul className="flex flex-col gap-2">
      {plots.map((p) => (
        <li key={p.id}>
          {render(p)}
        </li>
      ))}
    </ul>
  );
  const rowLink = (p: Plot, mo: string, right: React.ReactNode) => (
    <Link href={`/ruong-cua-toi/${p.id}?mo=${mo}`} className="flex min-h-14 items-center justify-between gap-2 rounded-2xl bg-white px-4 py-3 shadow-sm">
      <span className="min-w-0 truncate text-lg">
        {findCrop(p.crop)?.icon} {p.name}
      </span>
      <b className="shrink-0">{right}</b>
    </Link>
  );

  return (
    <section className="flex flex-col gap-4">
      {navBar(
        <>
          <WeatherTile
            variant="nav"
            lat={lat}
          lng={lng}
          crops={plots.map((p) => p.crop)}
          sprayDays={plots.flatMap((p) => planOf(p).filter((t) => !t.done && t.job === "phun_thuoc").map((t) => daysBetween(today, t.date)))}
        />
          {moodTile}
        <TileSheet variant="nav" icon="💰" label="Thu" value={priced.length ? formatMoneyShort(revenue) : "Nhập giá"} tone="bg-amber-50" title="Tiền thu dự kiến mùa này">
          <p className="text-3xl font-bold text-amber-800">{formatMoneyShort(revenue)}</p>
          {plotList((p) => rowLink(p, "thu", plotValue(p) != null ? formatMoneyShort(plotValue(p)!) : <span className="text-amber-800">Nhập giá →</span>))}
        </TileSheet>
        <TileSheet variant="nav" icon="🧾" label="Chi" value={formatMoneyShort(spentAll.all)} tone="bg-red-50" title="Chi phí mùa này">
          <p className="text-3xl font-bold text-red-800">{formatMoneyShort(spentAll.all)}</p>
          {spentAll.family > 0 && <p className="text-stone-600">Tiền mặt {formatMoneyShort(spentAll.cash)} · công nhà {formatMoneyShort(spentAll.family)}</p>}
          <p className="text-stone-600">Chạm vào thửa để ghi khoản chi.</p>
          {plotList((p) => rowLink(p, "chi", formatMoneyShort(costOf(p.id).all)))}
        </TileSheet>
        </>,
      )}

      <FarmScene plots={plots} mood={mood} />

      <div className="grid grid-cols-2 gap-2">
        <TileSheet
          icon={profit != null && profit < 0 ? "📉" : "📈"}
          label={profit != null && profit < 0 ? "Lỗ" : "Lời"}
          value={profit != null ? formatMoneyShort(Math.abs(profit)) : "—"}
          tone={profit == null ? "bg-white" : profit >= 0 ? "bg-green-50" : "bg-red-50"}
          title="Lời lỗ dự kiến"
        >
          <section className="rounded-2xl bg-white p-4 text-lg">
            <p className="flex justify-between"><span>💰 Thu dự kiến</span><b>{formatMoneyShort(revenue)}</b></p>
            <p className="flex justify-between"><span>🧾 Tiền mặt đã chi</span><b>− {formatMoneyShort(spentPriced)}</b></p>
            <hr className="my-2" />
            <p className="flex justify-between text-2xl"><span>{profit != null && profit < 0 ? "Lỗ" : "Lời"}</span><b className={profit != null && profit < 0 ? "text-red-700" : "text-green-800"}>{profit != null ? formatMoneyShort(Math.abs(profit)) : "—"}</b></p>
            {priced.length < plots.length && <p className="mt-2 text-base text-stone-600">Chưa tính {plots.length - priced.length} thửa chưa nhập giá.</p>}
          </section>
          {plotList((p) => {
            const v = plotValue(p);
            const pr = v != null ? v - costOf(p.id).cash : null;
            return rowLink(p, "thu", pr != null ? <span className={pr >= 0 ? "text-green-800" : "text-red-700"}>{pr >= 0 ? "lời" : "lỗ"} {formatMoneyShort(Math.abs(pr))}</span> : "—");
          })}
        </TileSheet>
        {nextHarvest && (
          <TileSheet icon="🧺" label="Sắp thu" value={relativeDay(nextHarvest.harvest_date)} sub={nextHarvest.name} tone="bg-lime-50" title="Lịch thu hoạch">
            {plotList((p) => rowLink(p, "viec", `${formatDateVN(p.harvest_date)} · ${relativeDay(p.harvest_date)}`))}
          </TileSheet>
        )}
      </div>

      <section className="rounded-3xl bg-white p-4 shadow-sm">
        <h2 className="text-xl font-bold">📋 Việc cần làm</h2>
        <p className="text-stone-600">Chạm ô vuông khi làm xong, chạm 👥 để thuê người.</p>
        {tasks.length === 0 ? (
          <p className="mt-3 text-lg">🎉 Không có việc gì trong 2 tuần tới.</p>
        ) : (
          <ul className="mt-3 flex flex-col gap-2">
            {tasks.map(({ plot, task }) => {
              const n = daysBetween(today, task.date);
              return (
                <li key={plot.id + task.key} className={`flex items-center gap-3 rounded-2xl bg-stone-50 p-3 ${n < 0 ? "border-l-8 border-red-500" : n <= 3 ? "border-l-8 border-amber-400" : ""}`}>
                  <CheckButton plotId={plot.id} t={{ key: task.key, title: task.title, done: false }} />
                  <Link href={`/ruong-cua-toi/${plot.id}`} className="min-w-0 flex-1">
                    <p className="text-lg font-semibold leading-tight">{task.title}</p>
                    <p className="text-stone-600">
                      {findCrop(plot.crop)?.icon} {plot.name} · <span className={n < 0 ? "font-semibold text-red-700" : ""}>{relativeDay(task.date)}</span>
                    </p>
                  </Link>
                  <Link href={findWorkersHref(plot, task)} aria-label={`Thuê người: ${task.title}`} className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-2xl">
                    👥
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </section>
  );
}
