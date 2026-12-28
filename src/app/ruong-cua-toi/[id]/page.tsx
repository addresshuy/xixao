import { Ico } from "@/components/ico";
import { AppNav } from "@/components/app-nav";
import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Loading } from "@/components/loading";
import { stagePhotos } from "@/lib/crop-photos";
import { TileSheet } from "@/components/tile-sheet";
import { WeatherTile } from "@/components/weather-card";
import { cropOf, daysBetween, isCustom, STAGES, stagesReached, type Stage } from "@/lib/crops";
import { formatDateVN, todayVN } from "@/lib/constants";
import { COST_COLUMNS, sumCosts, type Cost } from "@/lib/costs";
import { estimateKg, formatMoneyShort, plotValue } from "@/lib/money";
import { formatArea, planOf, plotProgress, PLOT_COLUMNS, relativeDay, type Plot } from "@/lib/plots";
import { getCurrentProfile } from "@/lib/supabase/server";
import { readVariety } from "@/lib/variety";
import { pestsNow, pestsOf } from "@/lib/pests";
import { loadBoard } from "@/lib/price-board";
import { priceCrop, refOf, trend } from "@/lib/prices";
import { distanceKm } from "@/lib/geo";
import { loadReports, outbreaksFor, OUTBREAK_DAYS, OUTBREAK_KM } from "@/lib/outbreaks";
import { aiEnabled } from "@/lib/ai";
import { PestRow } from "../../so-tay/pest-row";
import { deletePlot, setPlotStatus, setShareHarvest, updateHarvest } from "../actions";
import { CostCard } from "./cost-card";
import { PriceCard } from "./price-card";
import { CheckButton, HirePicker, StageProgress, type StagePest, type TaskRow } from "./task-list";
import { MarketPulse } from "./market-pulse";
import { SeedForm } from "@/components/seed-form";
import { GrowthPhotos, type PlotPhoto } from "./growth-photos";
import { VarietyCard } from "./variety-card";
import { InputLogCard } from "./input-log";
import { INPUT_LOG_COLUMNS, safeFrom, type InputLog } from "@/lib/thuoc";

async function PlotDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ mo?: string; gd?: string; "da-ghi"?: string }> }) {
  const { id } = await params;
  const { mo, gd, "da-ghi": daGhi } = await searchParams;
  const { supabase, userId, profile } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  if (profile?.role !== "farmer") redirect("/trang-chu");
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();

  const { data } = await supabase.from("plots").select(PLOT_COLUMNS).eq("id", id).maybeSingle();
  if (!data) notFound();
  const plot = data as Plot;
  const { data: costRows } = await supabase.from("plot_costs").select(COST_COLUMNS).eq("plot_id", plot.id).order("spent_on", { ascending: false });
  const costs = (costRows ?? []) as Cost[];
  const { data: inputRows } = await supabase.from("plot_inputs").select(INPUT_LOG_COLUMNS).eq("plot_id", plot.id).order("used_on", { ascending: false }).order("created_at", { ascending: false });
  const inputs = (inputRows ?? []) as InputLog[];
  const { data: photoRows } = await supabase.from("plot_photos").select("id, path, note, taken_on, public").eq("plot_id", plot.id).order("taken_on", { ascending: false }).order("created_at", { ascending: false });
  const growth = (photoRows ?? []) as PlotPhoto[];
  const safe = safeFrom(inputs);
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
      workers: t.workers ?? 1,
    };
  });
  const { reached, current } = stagesReached(plan, today);
  const todo = rows.filter((t) => !t.done);
  const next = todo[0];
  const nextReady = !!next && reached.includes(next.stage);
  const nextTask = next && plan.find((t) => t.key === next.key)!;
  const profit = revenue != null ? revenue - spent.cash : null;
  const pests = growing ? pestsNow(plot.crop, daysBetween(plot.start_date, today)) : [];
  const at = { lat: plot.lat ?? profile?.lat ?? null, lng: plot.lng ?? profile?.lng ?? null, district: profile?.district ?? null };
  const board = priceCrop(plot.crop) ? await loadBoard(supabase, at) : [];
  const ref = refOf(board, plot.crop);
  const nearby =
    growing && plot.crop !== "khac"
      ? outbreaksFor(
          plot.crop,
          { lat: plot.lat ?? profile?.lat ?? null, lng: plot.lng ?? profile?.lng ?? null, district: profile?.district ?? null, commune: profile?.commune ?? null },
          await loadReports(supabase, [plot.crop]),
          userId,
        )
      : [];

  // Sâu bệnh hay gặp ở từng giai đoạn: so khoảng ngày của giai đoạn với khoảng ngày hay gặp của bệnh
  const hot = new Set(nearby.map((o) => o.pest.key));
  const spans = STAGES.map((st) => {
    const ds = plan.filter((t) => t.stage === st.value).map((t) => daysBetween(plot.start_date, t.date));
    return ds.length ? { stage: st.value, from: Math.min(...ds) } : null;
  }).filter((x): x is { stage: Stage; from: number } => x != null);
  const lastDay = daysBetween(plot.start_date, plot.harvest_date);
  const stagePests: Partial<Record<Stage, StagePest[]>> = {};
  spans.forEach((sp, i) => {
    const from = i === 0 ? -999 : sp.from;
    const to = i + 1 < spans.length ? spans[i + 1].from - 1 : Math.max(lastDay, sp.from);
    const list = pestsOf(plot.crop).filter((p) => p.fromDay <= to && p.toDay >= from);
    if (list.length) stagePests[sp.stage] = list.map((p) => ({ key: p.key, icon: p.icon, name: p.name, href: `/so-tay/${p.crop}/${p.key}`, hot: hot.has(p.key) }));
  });

  // Giá quanh đây + bà con đang bán + thương lái đang cần mua loại này
  let market: React.ComponentProps<typeof MarketPulse> | null = null;
  if (priceCrop(plot.crop)) {
    const row = board.find((r) => r.crop === plot.crop);
    const { data: reqs } = await supabase
      .from("buy_requests")
      .select("price_max, radius_km, district, lat, lng")
      .eq("crop", plot.crop)
      .eq("status", "open")
      .neq("buyer_id", userId)
      .limit(100);
    const buyers = (reqs ?? []).filter(
      (r) =>
        (r.lat != null && r.lng != null && at.lat != null && at.lng != null
          ? distanceKm({ lat: r.lat, lng: r.lng }, { lat: at.lat, lng: at.lng }) <= Math.max(r.radius_km ?? 30, 30)
          : r.district != null && r.district === at.district),
    );
    const t = row ? trend(row.median, row.prev_median) : null;
    market = {
      plotId: plot.id,
      crop: plot.crop,
      cropLabel: crop.label,
      icon: crop.icon,
      price: ref?.price ?? null,
      note: ref?.note ?? null,
      trend: t?.dir === "up" ? t.text : null,
      sellers: row?.ask_n ?? 0,
      buyers: buyers.length,
      buyerTop: Math.max(0, ...buyers.map((b) => b.price_max ?? 0)) || null,
      daysLeft: growing ? daysBetween(today, plot.harvest_date) : null,
    };
  }

  return (
    <div className="flex flex-col gap-4 pt-4">
      <div>
        <Link href="/ruong-cua-toi" className="back"><Ico e="←" /> Ruộng của tôi</Link>
        <h1 className="mt-2 text-3xl font-bold text-green-800">
          <Ico e={crop?.icon} /> {plot.name}
        </h1>
        <div className="mt-1 flex flex-wrap items-center gap-2">
          <p className="text-stone-600">
            {crop.label}
            {formatArea(plot) ? `, ${formatArea(plot)}` : ""}
          </p>
          {(
            <TileSheet variant="chip" icon="🌱" label={variety ? "Giống" : "Ghi giống"} value={variety?.name} sub="" title="Giống đang trồng" defaultOpen={mo === "giong"}>
              <VarietyCard plotId={plot.id} cropLabel={crop.label} traitHints={crop.traitHints} dishHints={crop.dishHints} variety={variety} />
              <h3 className="mt-2 text-xl font-bold">Giống lấy ở đâu, trồng mấy vụ rồi?</h3>
              <SeedForm plotId={plot.id} seed={plot} />
            </TileSheet>
          )}
        </div>
        <div className="mt-2 flex items-center gap-3">
          <div className="h-3 flex-1 overflow-hidden rounded-full bg-stone-200" aria-hidden>
            <div className="h-full rounded-full bg-green-600" style={{ width: `${growing ? plotProgress(plot) : 100}%` }} />
          </div>
          <p className="shrink-0 font-semibold text-green-800">
            <Ico e="🧺" /> {growing ? relativeDay(plot.harvest_date) : "Đã thu hoạch"}
          </p>
        </div>
      </div>

      {market && <MarketPulse {...market} />}

      {growing && (
        <form action={setShareHarvest} className="flex flex-col gap-3 rounded-2xl bg-white p-4 border border-stone-200" data-testid="share-harvest">
          <input type="hidden" name="id" value={plot.id} />
          <input type="hidden" name="on" value={plot.share_harvest ? "0" : "1"} />
          <p>
            <b className="text-lg">{plot.share_harvest ? <><Ico e="🛻" /> Chợ, bách hoá đang thấy ngày thu</> : <><Ico e="🛻" /> Cho chợ, bách hoá thấy ngày thu?</>}</b>
            <span className="mt-1 block text-stone-600">
              {plot.share_harvest
                ? "Họ thấy tên bạn, xã, ngày thu dự kiến và sản lượng ước để gọi hỏi giữ hàng. Không thấy vị trí ruộng."
                : "Chợ, bách hoá quanh đây thấy ngày thu dự kiến, sản lượng ước và gọi hỏi giữ hàng trước."}
            </span>
          </p>
          <button className={plot.share_harvest ? "btn-soft w-full" : "btn-primary w-full"}>{plot.share_harvest ? "Tắt, không cho xem nữa" : "Bật cho chợ, bách hoá xem"}</button>
        </form>
      )}

      {growing && (
        <section className="rounded-3xl bg-white p-4 border border-stone-200 ring-2 ring-green-700/20">
          <p className="font-semibold text-stone-600">Việc tiếp theo</p>
          {next ? (
            <>
              <div className="mt-1 flex items-center gap-3">
                {nextReady && <CheckButton plotId={plot.id} t={next} big />}
                <div className="min-w-0 flex-1">
                  <p className="text-xl font-bold leading-tight">{next.title}</p>
                  <p className={next.late ? "font-semibold text-red-700" : next.soon ? "font-semibold text-amber-700" : "text-stone-600"}>
                    {next.relLabel === next.dateLabel ? next.relLabel : `${next.relLabel}, ${next.dateLabel}`}
                  </p>
                </div>
              </div>
              <div className={`mt-3 grid gap-2 ${nextReady ? "grid-cols-2" : ""}`}>
                {nextReady && <Link
                  href={`/dang-viec?${new URLSearchParams({ thua: plot.id, viec: next.key }).toString()}`}
                  className="flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-amber-100 px-3 text-lg font-bold text-amber-900"
                >
                  <Ico e="👥" /> Thuê người
                </Link>}
                <a href="#tien-do" className="flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-stone-100 px-3 text-lg font-bold">
                  <Ico e="📋" /> Còn {todo.length} việc
                </a>
              </div>
              {nextReady && nextTask?.workers && nextTask.workers > 1 && <p className="mt-2 text-stone-600">Việc này thường cần khoảng {nextTask.workers} người.</p>}
            </>
          ) : (
            <p className="mt-1 text-xl font-bold"><Ico e="🎉" /> Đã làm hết việc trong kế hoạch</p>
          )}
        </section>
      )}

      <StageProgress plotId={plot.id} photos={stagePhotos(plot)} rows={rows} reached={reached} current={current} initial={STAGES.find((s) => s.value === gd)?.value} editable={growing} pests={stagePests} cropLabel={crop.label.toLowerCase()} />
      <div className="-mt-2 flex flex-wrap justify-center gap-x-5">
        {growing && (
          <Link href={`/ruong-cua-toi/${plot.id}/sua-viec`} className="py-2 font-semibold text-green-800 underline"><Ico e="✏" /> Sửa việc của cả mùa vụ</Link>
        )}
        {!custom && (
          <Link href={`/so-tay/${crop.value}`} className="py-2 text-green-800 underline"><Ico e="📖" /> Cách trồng, bón phân {crop.label.toLowerCase()}</Link>
        )}
      </div>

      {!market && (
        <Link href={`/cho/ban?thua=${plot.id}`} className="btn-soft">
          <Ico e="🧺" /> Đăng bán nông sản thửa này
        </Link>
      )}

      <div className="grid grid-cols-3 gap-2">
        {growing && (
          <WeatherTile lat={plot.lat} lng={plot.lng} crops={[plot.crop]} sprayDays={plan.filter((t) => !t.done && t.job === "phun_thuoc").map((t) => daysBetween(today, t.date))} />
        )}
        <TileSheet
          icon={profit != null && profit < 0 ? "📉" : "💰"}
          label="Thu chi"
          value={profit != null ? `${profit < 0 ? "Lỗ" : "Lời"} ${formatMoneyShort(Math.abs(profit))}` : revenue == null ? "Nhập giá" : "—"}
          sub={`Chi ${formatMoneyShort(spent.all)}`}
          tone={profit == null ? "bg-amber-50" : profit >= 0 ? "bg-green-50" : "bg-red-50"}
          title="Thu chi, lời lỗ"
          defaultOpen={mo === "thu" || mo === "chi" || mo === "loi"}
        >
          <section className="rounded-2xl bg-white p-4 text-lg" data-testid="plot-money">
            <p className="flex justify-between"><span><Ico e="💰" /> Thu dự kiến</span><b>{revenue != null ? formatMoneyShort(revenue) : "chưa có giá"}</b></p>
            <p className="flex justify-between"><span><Ico e="🧾" /> Tiền mặt đã chi</span><b>− {formatMoneyShort(spent.cash)}</b></p>
            <hr className="my-2" />
            <p className="flex justify-between text-2xl"><span>{profit != null && profit < 0 ? "Lỗ" : "Lời"}</span><b className={profit != null && profit < 0 ? "text-red-700" : "text-green-800"}>{profit != null ? formatMoneyShort(Math.abs(profit)) : "—"}</b></p>
            {spent.family > 0 && revenue != null && (
              <p className="mt-2 text-stone-700">Nếu tính cả công nhà ({formatMoneyShort(spent.family)}): {revenue - spent.all >= 0 ? "lời" : "lỗ"} {formatMoneyShort(Math.abs(revenue - spent.all))}</p>
            )}
            {revenue == null && <p className="mt-2 text-stone-600">Nhập giá bán ở mục <Ico e="💰" /> Thu bên dưới để tính lời lỗ.</p>}
          </section>
          <h3 className="mt-2 text-xl font-bold"><Ico e="💰" /> Thu</h3>
          <PriceCard
            id={plot.id}
            cropLabel={crop.label}
            pricePerKg={plot.price_per_kg}
            priceDateLabel={plot.price_date ? formatDateVN(plot.price_date).toLowerCase().replace(/^(\d)/, "ngày $1") : null}
            expectedKg={plot.expected_kg}
            estimatedKg={estimateKg(plot.crop, plot.area, plot.area_unit)}
            refPrice={ref}
            cropKey={plot.crop}
          />
          <h3 className="mt-2 text-xl font-bold"><Ico e="🧾" /> Chi</h3>
          <CostCard
            plotId={plot.id}
            costs={costs}
            revenue={revenue}
            today={today}
            seedHint={variety?.seed_price ? String(variety.seed_price / 1000) : null}
          />
        </TileSheet>
        {growing && crop && (
          <TileSheet icon="🐛" label="Sâu bệnh" value={nearby.length ? "🚨 Gần bạn" : pests.length ? `${pests.length} cần để ý` : "Xem"} tone={nearby.length ? "bg-red-50" : "bg-lime-50"} title="Sâu bệnh cần để ý lúc này" defaultOpen={mo === "sau"}>
            {aiEnabled() && (
              <Link href={`/hoi-ai?cay=${crop.value}&thua=${plot.id}`} className="btn-primary text-center"><Ico e="📷" /> Chụp ảnh hỏi AI</Link>
            )}
            {nearby.length > 0 && (
              <section className="flex flex-col gap-2 rounded-2xl border-2 border-red-200 bg-white p-4" data-testid="pest-nearby">
                <p className="font-bold text-red-800"><Ico e="🚨" /> Bà con gần bạn đang báo bị</p>
                {nearby.slice(0, 3).map((o) => (
                  <Link key={o.pest.key} href={o.latestHref} className="flex min-h-12 items-center justify-between gap-2 rounded-xl bg-red-50 px-3 text-lg">
                    <span className="font-semibold">{o.pest.name}</span>
                    <span className="shrink-0 text-red-800">{o.count} người báo ›</span>
                  </Link>
                ))}
                <p className="text-sm text-stone-600">Trong {OUTBREAK_DAYS} ngày qua, cách thửa này khoảng {OUTBREAK_KM} cây số. Thăm đồng xem có dấu hiệu không.</p>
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
              <Link href="/so-tay" className="block py-2 text-center text-green-800 underline"><Ico e="📖" /> Mở Sổ tay nhà nông</Link>
            ) : (
            <Link href={`/so-tay/${crop.value}`} className="block py-2 text-center text-green-800 underline">Xem hết sâu bệnh {crop.label.toLowerCase()}</Link>
            )}
          </TileSheet>
        )}
        {(
          <TileSheet
            icon="💊"
            label="Thuốc, phân"
            value={safe && growing ? (safe <= plot.harvest_date ? "✅ Đủ ngày" : "⚠️ Chưa đủ") : inputs.length ? `${inputs.length} lần` : "Ghi"}
            tone={safe && growing && safe > plot.harvest_date ? "bg-red-50" : "bg-sky-50"}
            title="Nhật ký thuốc, phân"
            defaultOpen={mo === "nhat-ky"}
          >
            <InputLogCard plotId={plot.id} crop={plot.crop} logs={inputs} harvest={plot.harvest_date} justSaved={!!daGhi} />
          </TileSheet>
        )}
        <TileSheet icon="📷" label="Hình ruộng" value={growth.length ? `${growth.length} hình` : "Chụp"} tone="bg-lime-50" title="Hình ruộng theo ngày" defaultOpen={mo === "hinh"}>
          <GrowthPhotos plotId={plot.id} today={today} list={growth} />
        </TileSheet>
        {growing && (
          <TileSheet icon="👥" label="Thuê người" value={todo.length ? "Chọn việc" : "—"} tone="bg-amber-50" title="Thuê người làm" defaultOpen={mo === "thue"}>
            <HirePicker plotId={plot.id} rows={rows} preselect={next ? [next.key] : []} />
          </TileSheet>
        )}
        <TileSheet icon="⚙️" label="Thửa này" value={<span className="text-base">{formatDateVN(plot.harvest_date)}</span>} sub="ngày thu hoạch" title="Thửa này">
          <section className="rounded-2xl bg-white p-4">
            <p className="text-stone-600">
              {crop?.label}
              {formatArea(plot) ? `, ${formatArea(plot)}` : ""}, {crop?.startLabel} {formatDateVN(plot.start_date)}
            </p>
            {growing && (
              <form action={updateHarvest} className="mt-3">
                <label className="font-semibold" htmlFor="harvest_date"><Ico e="🧺" /> Ngày dự kiến thu hoạch</label>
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
            <button className="btn-primary">{growing ? <><Ico e="🧺" /> Đã thu hoạch xong</> : "Mở lại mùa vụ"}</button>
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
        <PlotDetail params={params} searchParams={searchParams as Promise<{ mo?: string; "da-ghi"?: string }>} />
      </Suspense>
      <AppNav />
    </>
  );
}
