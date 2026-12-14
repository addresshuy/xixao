import { AppNav } from "@/components/app-nav";
import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Loading } from "@/components/loading";
import { TileSheet } from "@/components/tile-sheet";
import { WeatherTile } from "@/components/weather-card";
import { cropOf, daysBetween, isCustom } from "@/lib/crops";
import { formatDateVN, todayVN } from "@/lib/constants";
import { COST_COLUMNS, sumCosts, type Cost } from "@/lib/costs";
import { estimateKg, formatMoneyShort, plotValue } from "@/lib/money";
import { formatArea, planOf, plotProgress, PLOT_COLUMNS, relativeDay, type Plot } from "@/lib/plots";
import { getCurrentProfile } from "@/lib/supabase/server";
import { readVariety } from "@/lib/variety";
import { pestsNow } from "@/lib/pests";
import { loadBoard } from "@/lib/price-board";
import { priceCrop, refOf } from "@/lib/prices";
import { loadReports, outbreaksFor, OUTBREAK_DAYS, OUTBREAK_KM } from "@/lib/outbreaks";
import { aiEnabled } from "@/lib/ai";
import { PestRow } from "../../so-tay/pest-row";
import { deletePlot, setPlotStatus, updateHarvest } from "../actions";
import { CostCard } from "./cost-card";
import { PriceCard } from "./price-card";
import { CheckButton, HirePicker, StageProgress, TaskList, type TaskRow } from "./task-list";
import { VarietyCard } from "./variety-card";

async function PlotDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ mo?: string }> }) {
  const { id } = await params;
  const { mo } = await searchParams;
  const { supabase, userId, profile } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  if (profile?.role !== "farmer") redirect("/trang-chu");
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();

  const { data } = await supabase.from("plots").select(PLOT_COLUMNS).eq("id", id).maybeSingle();
  if (!data) notFound();
  const plot = data as Plot;
  const { data: costRows } = await supabase.from("plot_costs").select(COST_COLUMNS).eq("plot_id", plot.id).order("spent_on", { ascending: false });
  const costs = (costRows ?? []) as Cost[];
  const crop = cropOf(plot);
  const custom = isCustom(crop);
  const plan = planOf(plot);
  const today = todayVN();
  const growing = plot.status === "growing";
  const variety = readVariety(plot.variety);
  const revenue = plotValue(plot);
  const spent = sumCosts(costs);

  const rows: TaskRow[] = plan.map((t) => {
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
      stage: t.stage,
    };
  });
  const todo = rows.filter((t) => !t.done);
  const next = todo[0];
  const nextTask = next && plan.find((t) => t.key === next.key)!;
  const profit = revenue != null ? revenue - spent.cash : null;
  const pests = growing ? pestsNow(plot.crop, daysBetween(plot.start_date, today)) : [];
  const ref = priceCrop(plot.crop) ? refOf(await loadBoard(supabase, { lat: plot.lat ?? profile?.lat ?? null, lng: plot.lng ?? profile?.lng ?? null, district: profile?.district ?? null }), plot.crop) : null;
  const nearby =
    growing && plot.crop !== "khac"
      ? outbreaksFor(
          plot.crop,
          { lat: plot.lat ?? profile?.lat ?? null, lng: plot.lng ?? profile?.lng ?? null, district: profile?.district ?? null, commune: profile?.commune ?? null },
          await loadReports(supabase, [plot.crop]),
          userId,
        )
      : [];

  return (
    <div className="flex flex-col gap-4 pt-4">
      <div>
        <Link href="/ruong-cua-toi" className="text-green-800 underline">← Ruộng của tôi</Link>
        <h1 className="mt-2 text-3xl font-bold text-green-800">
          {crop?.icon} {plot.name}
        </h1>
        <p className="text-stone-600">
          {variety ? variety.name : crop?.label}
          {formatArea(plot) ? ` · ${formatArea(plot)}` : ""}
        </p>
        <div className="mt-2 flex items-center gap-3">
          <div className="h-3 flex-1 overflow-hidden rounded-full bg-stone-200" aria-hidden>
            <div className="h-full rounded-full bg-green-600" style={{ width: `${growing ? plotProgress(plot) : 100}%` }} />
          </div>
          <p className="shrink-0 font-semibold text-green-800">
            🧺 {growing ? relativeDay(plot.harvest_date) : "Đã thu hoạch"}
          </p>
        </div>
      </div>

      {growing && (
        <section className="rounded-3xl bg-white p-4 shadow-sm ring-2 ring-green-700/20">
          <p className="font-semibold text-stone-600">Việc tiếp theo</p>
          {next ? (
            <>
              <div className="mt-1 flex items-center gap-3">
                <CheckButton plotId={plot.id} t={next} big />
                <div className="min-w-0 flex-1">
                  <p className="text-xl font-bold leading-tight">{next.title}</p>
                  <p className={next.late ? "font-semibold text-red-700" : next.soon ? "font-semibold text-amber-700" : "text-stone-600"}>
                    {next.relLabel} · {next.dateLabel}
                  </p>
                </div>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <Link
                  href={`/dang-viec?${new URLSearchParams({ thua: plot.id, viec: next.key }).toString()}`}
                  className="flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-amber-100 px-3 text-lg font-bold text-amber-900"
                >
                  👥 Thuê người
                </Link>
                <Link href={`/ruong-cua-toi/${plot.id}?mo=viec`} className="flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-stone-100 px-3 text-lg font-bold">
                  📋 Xem hết {todo.length} việc
                </Link>
              </div>
              {nextTask?.workers && nextTask.workers > 1 && <p className="mt-2 text-stone-600">Việc này thường cần khoảng {nextTask.workers} người.</p>}
            </>
          ) : (
            <p className="mt-1 text-xl font-bold">🎉 Đã làm hết việc trong kế hoạch</p>
          )}
        </section>
      )}

      <StageProgress plotId={plot.id} rows={rows} editable={growing} />

      <Link href={`/cho/ban?thua=${plot.id}`} className="btn-soft">
        🧺 Đăng bán nông sản thửa này
      </Link>

      <div className="grid grid-cols-3 gap-2">
        {growing && (
          <WeatherTile lat={plot.lat} lng={plot.lng} crops={[plot.crop]} sprayDays={plan.filter((t) => !t.done && t.job === "phun_thuoc").map((t) => daysBetween(today, t.date))} />
        )}
        <TileSheet icon="💰" label="Thu" value={revenue != null ? formatMoneyShort(revenue) : "Nhập giá"} tone="bg-amber-50" title="Tiền thu dự kiến" defaultOpen={mo === "thu"}>
          <PriceCard
            id={plot.id}
            cropLabel={crop?.label ?? ""}
            pricePerKg={plot.price_per_kg}
            priceDateLabel={plot.price_date ? formatDateVN(plot.price_date).toLowerCase().replace(/^(\d)/, "ngày $1") : null}
            expectedKg={plot.expected_kg}
            estimatedKg={estimateKg(plot.crop, plot.area, plot.area_unit)}
            refPrice={ref}
            cropKey={plot.crop}
          />
        </TileSheet>
        <TileSheet icon="🧾" label="Chi" value={formatMoneyShort(spent.all)} sub={costs.length ? `${costs.length} khoản` : "Ghi khoản chi"} tone="bg-red-50" title="Chi phí bỏ ra" defaultOpen={mo === "chi"}>
          <CostCard
            plotId={plot.id}
            costs={costs}
            revenue={revenue}
            today={today}
            seedHint={variety?.seed_price ? String(variety.seed_price / 1000) : null}
          />
        </TileSheet>
        <TileSheet
          icon={profit == null ? "📈" : profit >= 0 ? "📈" : "📉"}
          label={profit != null && profit < 0 ? "Lỗ" : "Lời"}
          value={profit != null ? formatMoneyShort(Math.abs(profit)) : "—"}
          tone={profit == null ? "bg-white" : profit >= 0 ? "bg-green-50" : "bg-red-50"}
          title="Lời lỗ dự kiến"
        >
          <section className="rounded-2xl bg-white p-4 text-lg">
            <p className="flex justify-between"><span>💰 Thu dự kiến</span><b>{revenue != null ? formatMoneyShort(revenue) : "chưa có giá"}</b></p>
            <p className="flex justify-between"><span>🧾 Tiền mặt đã chi</span><b>− {formatMoneyShort(spent.cash)}</b></p>
            <hr className="my-2" />
            <p className="flex justify-between text-2xl"><span>{profit != null && profit < 0 ? "Lỗ" : "Lời"}</span><b className={profit != null && profit < 0 ? "text-red-700" : "text-green-800"}>{profit != null ? formatMoneyShort(Math.abs(profit)) : "—"}</b></p>
            {spent.family > 0 && revenue != null && (
              <p className="mt-2 text-stone-700">Nếu tính cả công nhà ({formatMoneyShort(spent.family)}): {revenue - spent.all >= 0 ? "lời" : "lỗ"} {formatMoneyShort(Math.abs(revenue - spent.all))}</p>
            )}
            {revenue == null && <p className="mt-2 text-stone-600">Mở ô 💰 Thu để nhập giá hôm nay.</p>}
          </section>
        </TileSheet>
        {crop && (
          <TileSheet icon="🌱" label="Giống" value={variety ? <span className="line-clamp-2 text-base">{variety.name}</span> : "Ghi giống"} title="Giống đang trồng" defaultOpen={mo === "giong"}>
            <VarietyCard plotId={plot.id} crop={crop} variety={variety} />
          </TileSheet>
        )}
        <TileSheet icon="📋" label="Việc" value={`${todo.length} chưa làm`} sub={`Xong ${rows.length - todo.length}/${rows.length}`} title="Việc của thửa" defaultOpen={mo === "viec"}>
          <TaskList plotId={plot.id} rows={rows} editable={growing} />
          <p className="text-sm text-stone-600">{custom ? "Lịch chung cho cây tự thêm, bạn đánh dấu việc nào đã làm nhé." : `Lịch tham khảo theo ${crop.label.toLowerCase()}, tuỳ giống và thời tiết.`}</p>
          {custom && growing && (
            <Link href={`/ruong-cua-toi/${plot.id}/sua-viec`} className="block rounded-2xl bg-white py-3 text-center font-bold text-green-800 shadow-sm">✏️ Sửa việc: bỏ, thêm, chỉnh số người</Link>
          )}
          {!custom && (
            <Link href={`/so-tay/${crop.value}`} className="block py-2 text-center text-green-800 underline">📖 Cách trồng, bón phân {crop.label.toLowerCase()}</Link>
          )}
        </TileSheet>
        {growing && crop && (
          <TileSheet icon="🐛" label="Sâu bệnh" value={nearby.length ? "🚨 Gần bạn" : pests.length ? `${pests.length} cần để ý` : "Xem"} tone={nearby.length ? "bg-red-50" : "bg-lime-50"} title="Sâu bệnh cần để ý lúc này" defaultOpen={mo === "sau"}>
            {aiEnabled() && (
              <Link href={`/hoi-ai?cay=${crop.value}&thua=${plot.id}`} className="btn-primary text-center">📷 Chụp ảnh hỏi AI</Link>
            )}
            {nearby.length > 0 && (
              <section className="flex flex-col gap-2 rounded-2xl border-2 border-red-200 bg-white p-4" data-testid="pest-nearby">
                <p className="font-bold text-red-800">🚨 Bà con gần bạn đang báo bị</p>
                {nearby.slice(0, 3).map((o) => (
                  <Link key={o.pest.key} href={`/bang-tin/${o.latestPostId}`} className="flex min-h-12 items-center justify-between gap-2 rounded-xl bg-red-50 px-3 text-lg">
                    <span className="font-semibold">{o.pest.name}</span>
                    <span className="shrink-0 text-red-800">{o.count} người báo ›</span>
                  </Link>
                ))}
                <p className="text-sm text-stone-600">Trong {OUTBREAK_DAYS} ngày qua, cách thửa này khoảng {OUTBREAK_KM} km. Thăm đồng xem có dấu hiệu không.</p>
              </section>
            )}
            {pests.length ? (
              <div className="flex flex-col gap-2">
                <p className="text-stone-700">Ngày thứ {daysBetween(plot.start_date, today)} của {crop.label.toLowerCase()}, thăm đồng để ý:</p>
                {pests.map((p) => <PestRow key={p.key} p={p} />)}
              </div>
            ) : (
              <p className="rounded-2xl bg-white p-4">Giai đoạn này ít sâu bệnh. Vẫn nên thăm đồng mỗi tuần.</p>
            )}
            {custom ? (
              <Link href="/so-tay" className="block py-2 text-center text-green-800 underline">📖 Mở Sổ tay nhà nông</Link>
            ) : (
            <Link href={`/so-tay/${crop.value}`} className="block py-2 text-center text-green-800 underline">Xem hết sâu bệnh {crop.label.toLowerCase()}</Link>
            )}
          </TileSheet>
        )}
        {growing && (
          <TileSheet icon="👥" label="Thuê người" value={todo.length ? "Chọn việc" : "—"} tone="bg-amber-50" title="Thuê người làm" defaultOpen={mo === "thue"}>
            <HirePicker plotId={plot.id} rows={rows} preselect={next ? [next.key] : []} />
          </TileSheet>
        )}
        <TileSheet icon="⚙️" label="Thửa này" value={<span className="text-base">{formatDateVN(plot.harvest_date)}</span>} sub="ngày thu hoạch" title="Thửa này">
          <section className="rounded-2xl bg-white p-4">
            <p className="text-stone-600">
              {crop?.label}
              {formatArea(plot) ? ` · ${formatArea(plot)}` : ""} · {crop?.startLabel} {formatDateVN(plot.start_date)}
            </p>
            {growing && (
              <form action={updateHarvest} className="mt-3">
                <label className="font-semibold" htmlFor="harvest_date">🧺 Ngày dự kiến thu hoạch</label>
                <div className="mt-1 flex gap-2">
                  <input type="hidden" name="id" value={plot.id} />
                  <input id="harvest_date" type="date" name="harvest_date" min={plot.start_date} defaultValue={plot.harvest_date} className="input min-w-0 flex-1" />
                  <button className="shrink-0 rounded-xl bg-green-700 px-4 font-semibold text-white">Lưu</button>
                </div>
              </form>
            )}
            {plot.note && <p className="mt-3 rounded-xl bg-stone-50 p-3">{plot.note}</p>}
          </section>
          <form action={setPlotStatus}>
            <input type="hidden" name="id" value={plot.id} />
            <input type="hidden" name="status" value={growing ? "harvested" : "growing"} />
            <button className="btn-primary">{growing ? "🧺 Đã thu hoạch xong" : "Mở lại mùa vụ"}</button>
          </form>
          <details className="text-center">
            <summary className="cursor-pointer py-3 text-red-700 underline">Xoá thửa này</summary>
            <form action={deletePlot} className="mt-2 rounded-2xl bg-red-50 p-4">
              <input type="hidden" name="id" value={plot.id} />
              <p className="mb-3 text-red-900">Xoá thửa và toàn bộ kế hoạch, chi phí? Không khôi phục được.</p>
              <button className="w-full rounded-xl bg-red-700 px-4 py-3 font-semibold text-white">Xoá luôn</button>
            </form>
          </details>
        </TileSheet>
      </div>
    </div>
  );
}

export default function PlotPage({ params, searchParams }: PageProps<"/ruong-cua-toi/[id]">) {
  return (
    <>
      <Suspense fallback={<Loading />}>
        <PlotDetail params={params} searchParams={searchParams as Promise<{ mo?: string }>} />
      </Suspense>
      <AppNav />
    </>
  );
}
