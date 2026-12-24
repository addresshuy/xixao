import Link from "next/link";
import { CropThumb } from "@/components/crop-thumb";
import { Ico } from "@/components/ico";
import { SlideRow } from "@/components/slide-row";
import { WeatherTile } from "@/components/weather-card";
import { alertFacts } from "@/components/alert-card";
import { alertKind, alertTitle, fmtMeasure, isDoubtful, loadAlerts, salinityTone, type Alert } from "@/lib/alerts";
import { loadBoard } from "@/lib/price-board";
import { cropOf, daysBetween } from "@/lib/crops";
import { todayVN } from "@/lib/constants";
import { loadReports, outbreaksFor } from "@/lib/outbreaks";
import { pestsNow } from "@/lib/pests";
import { priceCrop, priceHref, refOf, vnd } from "@/lib/prices";
import type { createClient } from "@/lib/supabase/server";
import { FERTS, unitPrice } from "@/lib/thuoc";
import { loadInputPrices } from "@/lib/thuoc-load";

type Supabase = Awaited<ReturnType<typeof createClient>>;
type Who = { id: string; role: string | null; lat: number | null; lng: number | null; commune: string | null; district: string | null; buy_crops?: string[] | null };

/** Một thẻ trong hàng: nhãn nhỏ, câu chính to, một dòng giải thích. `urgent`: nền đỏ nhạt. */
function InfoCard({ href, icon, label, value, sub, urgent = false, testid }: { href: string; icon: React.ReactNode; label: string; value: string; sub: string; urgent?: boolean; testid?: string }) {
  return (
    <li className="flex shrink-0 snap-start">
      <Link href={href} data-testid={testid} className={`flex w-41 flex-col gap-1 rounded-3xl border p-3 ${urgent ? "border-red-200 bg-red-50" : "border-stone-200 bg-white"}`}>
        <span className="flex items-center gap-2 leading-tight font-semibold text-stone-700">
          <span className={`flex h-7 w-7 shrink-0 items-center justify-center text-2xl ${urgent ? "text-red-700" : "text-brand"}`} aria-hidden>{icon}</span>
          {label}
        </span>
        <b className={`line-clamp-2 text-xl leading-tight ${urgent ? "text-red-700" : "text-brand-dark"}`}>{value}</b>
        <span className="line-clamp-2 leading-tight text-stone-600">{sub}</span>
      </Link>
    </li>
  );
}

/** Hàng thẻ vuốt ngang đầu trang Tin quanh xóm: nước mặn, mực nước, thời tiết, giá nông sản, giá phân bón, sâu bệnh. Chuyện gấp đứng đầu. */
export async function InfoRow({ supabase, me }: { supabase: Supabase; me: Who }) {
  const [alerts, salt, board, inputs, plots] = await Promise.all([
    loadAlerts(supabase, me, { limit: 30 }),
    supabase.rpc("salinity_board", { p_km: 20 }).then((r) => (r.data ?? []) as { place: string; now_avg: number; n_now: number }[]),
    loadBoard(supabase, me),
    loadInputPrices(supabase, me),
    me.role === "farmer"
      ? supabase.from("plots").select("crop, crop_name, start_date").eq("owner_id", me.id).eq("status", "growing").order("harvest_date").then((r) => (r.data ?? []) as { crop: string; crop_name: string | null; start_date: string }[])
      : Promise.resolve([]),
  ]);

  const urgent: React.ReactNode[] = [];
  const normal: React.ReactNode[] = [];

  // Nước mặn: số bà con đo (cao nhất quanh đây); không ai đo thì lấy tin báo; không có gì thì nhờ báo
  const worst = salt[0];
  const saltAlert = alerts.find((a) => a.kind === "man" && !isDoubtful(a));
  let saltCard: React.ReactNode = null;
  if (worst) {
    const n = Number(worst.now_avg);
    const hot = n >= 1;
    saltCard = (
      <InfoCard key="man" testid="info-man" href="/bao-nhanh/do-man" icon={<Ico e="🌊" />} label="Nước mặn" value={fmtMeasure(n)} sub={n > 2 ? "Đừng bơm vô ruộng lúa" : `${salinityTone(n).label}, ở ${worst.place}`} urgent={hot} />
    );
    (hot ? urgent : normal).push(saltCard);
  } else if (saltAlert) {
    saltCard = <InfoCard key="man" testid="info-man" href={`/bao-nhanh/${saltAlert.id}`} icon={<Ico e="🌊" />} label="Nước mặn" value="Có nhà báo mặn" sub={saltAlert.body ?? "Đo thử trước khi bơm"} urgent />;
    urgent.push(saltCard);
  }

  // Chuyện gấp khác (sâu bệnh, mưa đá, mất trộm...): hai tin đầu
  for (const a of alerts.filter((x) => x.kind !== "man" && x.kind !== "nuoc" && !isDoubtful(x)).slice(0, 2)) {
    const k = alertKind(a.kind)!;
    urgent.push(
      <InfoCard key={a.id} testid="info-alert" href={`/bao-nhanh/${a.id}`} icon={<Ico e={k.icon} />} label={k.label} value={alertFacts(a) || a.body || "Bà con vừa báo"} sub={a.yes_count > 1 ? `${a.yes_count} nhà báo` : `Một nhà ở ${a.commune ?? "gần đây"} báo`} urgent />,
    );
  }

  // Mực nước: chỉ hiện khi có nhà báo. Báo lên và báo xuống cùng lúc thì lấy tin mới nhất.
  const water = alerts.filter((a) => a.kind === "nuoc" && !isDoubtful(a)).sort((a, b) => b.created_at.localeCompare(a.created_at))[0] as Alert | undefined;
  if (water) {
    normal.push(
      <InfoCard key="nuoc" testid="info-nuoc" href={`/bao-nhanh/${water.id}`} icon={<Ico e="↕" />} label="Mực nước" value={alertTitle(water)} sub={`${water.yes_count} nhà ở ${water.commune ?? "gần đây"} báo`} />,
    );
  }

  normal.push(
    <li key="wx" className="flex shrink-0 snap-start">
      <WeatherTile variant="info" lat={me.lat} lng={me.lng} crops={[]} sprayDays={[]} />
    </li>,
  );

  // Giá: cây nhà mình trồng (hoặc loại thương lái theo dõi) trước, không có thì loại nhiều người báo
  const wanted = [...plots.map((p) => (p.crop === "khac" && p.crop_name ? `x:${p.crop_name}` : p.crop)), ...(me.buy_crops ?? [])];
  const rows = board.filter((r) => r.median != null && priceCrop(r.crop));
  const mine = wanted.flatMap((c) => rows.find((r) => r.crop === c) ?? []);
  // Tối đa 3 thẻ giá, thẻ đầu là cây nhà mình
  const shown = [...new Set([...mine, ...rows])].slice(0, 3);
  for (const best of shown) {
    const c = priceCrop(best.crop)!;
    normal.push(<InfoCard key={`gia-${best.crop}`} testid="home-prices" href={wanted.includes(best.crop) ? priceHref(best.crop) : "/gia"} icon={<CropThumb k={best.crop} icon={c.icon} size="h-8 w-8" text="text-2xl" />} label={c.label} value={vnd(refOf(board, best.crop)!.price)} sub="một ký, chạm xem thêm" />);
  }
  if (!shown.length) {
    normal.push(<InfoCard key="gia" testid="home-prices" href="/gia" icon={<Ico e="💹" />} label="Giá nông sản" value="Chưa ai báo giá" sub="Chạm để báo giúp bà con" />);
  }

  // Phân bón: món bà con báo gần đây nhất; chưa ai báo thì giá ước của Urê
  const got = inputs.filter((p) => FERTS.some((f) => f.key === p.item)).sort((a, b) => b.last_at.localeCompare(a.last_at))[0];
  const fert = FERTS.find((f) => f.key === got?.item) ?? FERTS[0];
  const fp = unitPrice(fert.key, inputs);
  normal.push(
    <InfoCard key="phan" testid="info-phan" href="/thuoc/gia" icon={<Ico e="📦" />} label={fert.name.replace(/\s*\(.*\)$/, "").replace(/^(?!Phân|Vôi|Lân|Kali)/, "Phân ")} value={vnd(fp.price)} sub={`${fert.pack}, ${fp.reported ? "bà con báo" : "giá ước"}`} />,
  );

  // Sâu bệnh: bà con gần đây đang báo trên cây nhà mình, không có thì sâu bệnh cần để ý theo tuổi cây
  const today = todayVN();
  const reports = plots.length ? await loadReports(supabase, [...new Set(plots.map((p) => p.crop))]) : [];
  const near = plots.flatMap((p) => outbreaksFor(p.crop, me, reports, me.id).map((o) => ({ o, crop: cropOf(p) })))[0];
  const watch = plots.flatMap((p) => pestsNow(p.crop, daysBetween(p.start_date, today)).slice(0, 1).map((pest) => ({ pest, crop: cropOf(p) })))[0];
  normal.push(
    near ? (
      <InfoCard key="sau" testid="info-sau" href={near.o.latestHref} icon={<Ico e="🐛" />} label="Sâu bệnh" value={near.o.pest.name} sub={`${near.o.count} người gần đây báo trên ${near.crop.label.toLowerCase()}`} urgent />
    ) : watch ? (
      <InfoCard key="sau" testid="info-sau" href={`/so-tay/${watch.pest.crop}/${watch.pest.key}`} icon={<Ico e="🐛" />} label="Sâu bệnh" value={`Để ý ${watch.pest.name}`} sub={`${watch.crop.label} nhà bạn đang tuổi hay bị`} />
    ) : (
      <InfoCard key="sau" testid="info-sau" href="/so-tay" icon={<Ico e="🐛" />} label="Sâu bệnh" value="Xem cách trị" sub="Theo từng loại cây" />
    ),
  );
  if (!saltCard) normal.push(<InfoCard key="man" testid="info-man" href="/bao-nhanh/moi?loai=man" icon={<Ico e="🌊" />} label="Nước mặn" value="Chưa ai đo" sub="Có máy đo thì báo giúp" />);

  return (
    <section aria-label="Tin nhanh quanh xóm" data-testid="info-row">
      <SlideRow label="Tin nhanh">
        {urgent}
        {normal}
        <InfoCard href="/bao-nhanh" icon={<Ico e="📣" />} label="Báo nhanh" value={alerts.length ? `Xem ${alerts.length} tin báo` : "Báo cho xóm"} sub="Nước, sâu rầy, mưa đá, trộm" testid="info-all" />
      </SlideRow>
    </section>
  );
}
