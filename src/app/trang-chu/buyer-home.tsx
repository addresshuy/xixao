import { ChevronRight, Plus, Store, Truck, Wallet } from "lucide-react";
import Link from "next/link";
import { CropThumb } from "@/components/crop-thumb";
import { MarketContact } from "@/components/market-contact";
import { addDays, formatDateVN, lowerFirst, todayVN } from "@/lib/constants";
import { buyerHasTruck, DEAL_COLUMNS, dealKg, dealOther, dealTitle, type Deal } from "@/lib/deal";
import { deliveryDriver } from "@/lib/deliveries";
import { formatDistance, type Place } from "@/lib/geo";
import { contactPhone } from "@/lib/help";
import { cropIcon, formatQty, REQUEST_COLUMNS, type BuyRequest } from "@/lib/market";
import { buyerKm, marketCropHref, marketKey } from "@/lib/market-crops";
import { loadBoard } from "@/lib/price-board";
import { PRICE_KM, priceCrop, priceHref, refOf, vnd, vnd100 } from "@/lib/prices";
import { isRetail, needQty, needs, type Need } from "@/lib/retail";
import type { createClient } from "@/lib/supabase/server";
import { openListings, within } from "../cho/near";
import { loadIncoming, type Incoming } from "../giao-hang/load";
import { goodsText, whenText } from "../giao-hang/parts";

type Supabase = Awaited<ReturnType<typeof createClient>>;
type Me = Place & { id: string; buy_crops: string[] | null; buy_radius_km: number | null; vehicles: string[]; haul_on: boolean; buy_truck: boolean | null; buy_kind: string | null };

/** Hàng sắp về: việc gấp nhất đứng trước (chưa có người đi lấy), rồi tới các chuyến gần nhất. */
function IncomingSection({ x, me, always }: { x: Incoming; me: string; always: boolean }) {
  const next = [
    ...x.arrived.map((d) => ({ key: d.id, date: d.pickup_date, href: `/cho/don/${d.id}`, title: "Tới rồi, chờ cân", sub: `${dealTitle(d)}, ${formatQty(dealKg(d))}, của ${dealOther(d, me).name}` })),
    ...x.trips.map(({ d, deals }) => ({ key: d.id, date: d.ship_date, href: `/giao-hang/${d.id}`, title: `${whenText(d.ship_date, d.ship_time)}, ${formatQty(deals.reduce((s, y) => s + dealKg(y), 0))}`, sub: `${deliveryDriver(d)?.name ?? "Chưa có xe nhận,"} ${deliveryDriver(d) ? "chở" : "đang tìm"} ${goodsText(deals, me)}` })),
    ...x.byFarmer.map((d) => ({ key: d.id, date: d.pickup_date, href: `/cho/don/${d.id}`, title: `${formatDateVN(d.pickup_date)}, ${formatQty(dealKg(d))}`, sub: `${dealOther(d, me).name} chở ${lowerFirst(dealTitle(d))} tới` })),
  ].sort((a, b) => a.date.localeCompare(b.date));
  if (!next.length && !x.todo.length && !always) return null;
  return (
    <section className="flex flex-col gap-3" data-testid="buyer-incoming">
      <h2 className="text-xl font-bold">Hàng sắp về</h2>
      {x.todo.length > 0 && (
        <Link href="/giao-hang" className="flex items-center gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4" data-testid="home-need-driver">
          <Truck aria-hidden className="h-8 w-8 shrink-0 text-brand" />
          <span className="min-w-0 flex-1"><b className="block text-lg leading-tight">{x.todo.length} đơn chưa có người đi lấy</b>Gần nhất {formatDateVN(x.todo[0].pickup_date).toLowerCase()}: {lowerFirst(dealTitle(x.todo[0]))}, {formatQty(dealKg(x.todo[0]))}</span>
          <ChevronRight aria-hidden className="h-6 w-6 shrink-0 text-stone-500" />
        </Link>
      )}
      {next.length > 0 && (
        <ul className="card py-1!">
          {next.slice(0, 3).map((r) => (
            <li key={r.key} className="border-b border-stone-200 last:border-0">
              <Link href={r.href} className="flex items-center gap-3 py-3">
                <span className="min-w-0 flex-1"><b className="block text-lg leading-tight">{r.title}</b><span className="text-stone-600">{r.sub}</span></span>
                <ChevronRight aria-hidden className="h-6 w-6 shrink-0 text-stone-500" />
              </Link>
            </li>
          ))}
        </ul>
      )}
      {!next.length && !x.todo.length && <p className="rounded-2xl bg-stone-50 p-4 text-stone-700">Chưa có hàng nào sắp về. Chốt giá với chủ ruộng xong thì hiện ở đây.</p>}
      {(next.length > 0 || x.todo.length > 0) && <Link href="/giao-hang" className="btn-line">Xem hết hàng về</Link>}
    </section>
  );
}

/** Đang cần: mỗi loại đã chốt được bao nhiêu trong ngày mai, tuần này; còn thiếu thì tìm thêm. */
function NeedsSection({ list, always, km }: { list: Need[]; always: boolean; km: number }) {
  if (!list.length && !always) return null;
  return (
    <section className="flex flex-col gap-3" data-testid="buyer-needs">
      <h2 className="text-xl font-bold">Đã đủ hàng chưa?</h2>
      {list.length === 0 && <p className="rounded-2xl bg-stone-50 p-4 text-stone-700">Bạn ghi mỗi ngày, mỗi tuần cần loại nào, bao nhiêu ký. App tính còn thiếu bao nhiêu và báo chủ ruộng đang trồng loại đó.</p>}
      {list.map(({ r, label, have, lack }) => {
        const key = marketKey(r.crop, r.crop_label);
        const full = lack === 0;
        return (
          <article key={r.id} className="card flex flex-col gap-2" data-testid="buyer-need">
            <Link href={`/cho/can-mua/${r.id}`} className="flex items-center gap-3">
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-mint" aria-hidden><CropThumb k={key} icon={cropIcon(r.crop)} size="h-12 w-12" text="text-3xl" /></span>
              <span className="min-w-0 flex-1">
                <b className="block text-lg leading-tight">{[r.crop_label, r.variety].filter(Boolean).join(" ")}</b>
                <span className="text-stone-600">Cần {needQty(r)}</span>
              </span>
              <ChevronRight aria-hidden className="h-6 w-6 shrink-0 text-stone-500" />
            </Link>
            <span className="block h-3 overflow-hidden rounded-full bg-stone-100" aria-hidden><span className={`block h-full rounded-full ${full ? "bg-brand" : "bg-amber-400"}`} style={{ width: `${Math.min(100, Math.round((have / Number(r.quantity_kg)) * 100))}%` }} /></span>
            <p className={`text-lg font-bold ${full ? "text-brand-dark" : "text-amber-900"}`}>{label ? `${label} ` : ""}{full ? (label ? "đủ hàng" : "Đủ hàng") : `${label ? "còn thiếu" : "Còn thiếu"} ${formatQty(lack)}`}</p>
            {have > 0 && !full && <p className="-mt-2 text-stone-600">Đã chốt {formatQty(have)}</p>}
            {!full && <Link href={marketCropHref(key, { km })} className="btn-soft">Tìm thêm {lowerFirst(r.crop_label)}</Link>}
          </article>
        );
      })}
      <Link href="/cho/can-mua/moi" className={list.length ? "btn-line" : "btn-primary"}><Plus aria-hidden className="h-6 w-6" /> {list.length ? "Ghi thêm loại cần mua" : "Ghi loại cần mua"}</Link>
    </section>
  );
}

/**
 * Đầu trang Tin xóm của thương lái. Chợ đầu mối, siêu thị, bách hoá lo đủ hàng mỗi ngày: hàng sắp về, còn thiếu gì đứng trước.
 * Thương lái, vựa mua gom thì giá mua hôm nay đứng trước.
 */
export async function BuyerHome({ supabase, me }: { supabase: Supabase; me: Me }) {
  const km = buyerKm(me.buy_radius_km);
  const retail = isRetail(me.buy_kind);
  const today = todayVN();
  const [week, day, { rows }, incoming, { data: wants }, { data: past }] = await Promise.all([
    loadBoard(supabase, me),
    loadBoard(supabase, me, false, 1),
    openListings(supabase, me.id),
    loadIncoming(supabase, me.id),
    supabase.from("buy_requests").select(REQUEST_COLUMNS).eq("buyer_id", me.id).eq("status", "open").order("created_at").limit(20),
    // Đơn đã giao xong cũng tính vào phần đã đủ của tuần, tháng này
    supabase.from("produce_offers").select(DEAL_COLUMNS).eq("buyer_id", me.id).eq("status", "done").gte("pickup_date", addDays(today, -200)).order("pickup_date", { ascending: false }).limit(300),
  ]);
  const need = needs((wants ?? []) as unknown as BuyRequest[], [...incoming.deals, ...((past ?? []) as unknown as Deal[])], today).sort((a, b) => Number(b.lack > 0) - Number(a.lack > 0));
  const mine = new Set(me.buy_crops ?? []);
  const prices = week
    .map((r) => {
      const c = priceCrop(r.crop);
      // Có người báo trong 24 giờ thì lấy giá đó và so với 24 giờ trước; không thì giá cả tuần
      const d = day.find((x) => x.crop === r.crop && x.median != null);
      const now = d ?? r;
      if (!c || now.median == null) return null;
      return { key: r.crop, label: c.label, icon: c.icon, price: now.median, low: now.low, high: now.high, diff: d?.prev_median != null ? d.median! - d.prev_median : null, today: !!d };
    })
    .filter((x) => x != null)
    .sort((a, b) => Number(mine.has(b.key)) - Number(mine.has(a.key)))
    .slice(0, mine.size ? Math.max(3, Math.min(5, mine.size)) : 4);

  const goods = within(me, rows.filter((l) => !mine.size || mine.has(l.crop)), km)
    .sort((a, b) => (a.item.price_per_kg ?? Infinity) - (b.item.price_per_kg ?? Infinity) || (a.km ?? 999) - (b.km ?? 999))
    .slice(0, 4);
  // Rẻ hơn giá tham khảo quanh đây bao nhiêu, làm tròn 100đ
  const under = (l: (typeof goods)[number]["item"]) => {
    const ref = refOf(week, marketKey(l.crop, l.crop_label));
    return ref && l.price_per_kg ? Math.round((ref.price - l.price_per_kg) / 100) * 100 : 0;
  };

  const pricePart = (
    <section className="flex flex-col gap-3" data-testid="buyer-prices">
      <h2 className="text-xl font-bold">Giá mua hôm nay</h2>
      {prices.length > 0 ? (
        <ul className="card py-1!">
          {prices.map((p) => (
            <li key={p.key} className="border-b border-stone-200 last:border-0">
              <Link href={priceHref(p.key)} className="flex items-center gap-3 py-3">
                <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-mint" aria-hidden><CropThumb k={p.key} icon={p.icon} size="h-12 w-12" text="text-3xl" /></span>
                <span className="min-w-0 flex-1">
                  <b className="block text-lg leading-tight">{p.label}</b>
                  {p.low != null && p.high != null && p.high > p.low && <span className="text-stone-600">Từ {vnd100(p.low)} tới {vnd100(p.high)}</span>}
                </span>
                <span className="shrink-0 text-right">
                  <b className="block text-xl font-extrabold text-brand-dark">{vnd(p.price)}</b>
                  {p.diff != null ? (
                    <span className={`font-semibold ${p.diff > 0 ? "text-brand-dark" : p.diff < 0 ? "text-red-700" : "text-stone-600"}`}>{p.diff > 0 ? `tăng ${vnd(p.diff)}` : p.diff < 0 ? `giảm ${vnd(-p.diff)}` : "như hôm qua"}</span>
                  ) : (
                    <span className="text-stone-600">{p.today ? "mới báo" : "trong tuần"}</span>
                  )}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-2xl bg-stone-50 p-4 text-stone-700">Tuần này quanh đây chưa ai báo giá.</p>
      )}
      <p className="text-stone-600">Giá một ký mua tại ruộng, trong {PRICE_KM} cây số.</p>
      <Link href="/gia/bao" className="btn-soft"><Wallet aria-hidden className="h-6 w-6" /> Báo giá tôi đang mua</Link>
    </section>
  );
  const goodsPart = (
    <section className="flex flex-col gap-3" data-testid="buyer-goods">
      <h2 className="text-xl font-bold">{retail ? `Hàng đang bán trong ${km} cây số` : "Hàng đang bán, giá thấp trước"}</h2>
      {goods.length === 0 && <p className="rounded-2xl bg-stone-50 p-4 text-stone-700">Quanh đây chưa có ai đăng bán {mine.size ? "loại bạn mua" : "hàng"}. Có tin mới app báo bạn ngay.</p>}
      {goods.map(({ item: l, km: far, sameCommune }) => {
        const u = under(l);
        const dist = formatDistance(far, sameCommune);
        const name = [l.crop_label, l.variety].filter(Boolean).join(" ");
        return (
          <article key={l.id} className="card flex flex-col gap-3" data-testid="buyer-good">
            <Link href={`/cho/${l.id}`} className="flex items-center gap-3">
              <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-mint" aria-hidden><CropThumb k={marketKey(l.crop, l.crop_label)} icon={cropIcon(l.crop)} size="h-14 w-14" text="text-4xl" /></span>
              <span className="min-w-0">
                <b className="block text-lg leading-tight">{name}</b>
                <span className="text-stone-600">{[l.owner?.full_name, formatQty(l.quantity_kg), dist && `cách ${dist}`].filter(Boolean).join(", ")}</span>
              </span>
            </Link>
            <p className="text-2xl font-extrabold text-brand-dark">{l.price_per_kg ? <>{vnd(l.price_per_kg)} <span className="text-base font-semibold text-stone-600">một ký</span></> : <span className="text-lg">Giá hai bên nói chuyện</span>}</p>
            {u > 0 && <p className="-mt-2 font-semibold text-brand-dark">Thấp hơn giá quanh đây {vnd(u)}</p>}
            <MarketContact toId={l.owner_id} phone={contactPhone(l.for_phone, l.owner?.phone) ?? null} name={l.owner?.full_name} listing={l.id} lot={`${name}, ${formatQty(l.quantity_kg)}`} buying />
          </article>
        );
      })}
      <Link href="/cho" className="btn-line">Xem hết hàng trong chợ</Link>
    </section>
  );

  return (
    <div className="flex flex-col gap-4">
      {!me.buy_kind ? (
        <Link href="/ho-so/noi-nhan" className="flex items-center gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4" data-testid="ask-kind">
          <Store aria-hidden className="h-8 w-8 shrink-0 text-brand" />
          <span><b className="block text-lg leading-tight">Bạn mua cho chợ đầu mối, siêu thị hay bách hoá?</b>Ghi chỗ nhận, giờ nhận hàng một lần cho chủ ruộng biết.</span>
        </Link>
      ) : me.buy_truck == null && !buyerHasTruck(me) && (
        <Link href="/ho-so/xe-thu-mua" className="flex items-center gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4" data-testid="ask-truck">
          <Truck aria-hidden className="h-8 w-8 shrink-0 text-brand" />
          <span><b className="block text-lg leading-tight">Bạn có xe tới lấy hàng không?</b>Ghi một lần, bà con biết khỏi tìm xe.</span>
        </Link>
      )}
      {retail ? (
        <>
          <IncomingSection x={incoming} me={me.id} always />
          <NeedsSection list={need} always km={km} />
          {goodsPart}
          {pricePart}
        </>
      ) : (
        <>
          {pricePart}
          <IncomingSection x={incoming} me={me.id} always={false} />
          <NeedsSection list={need} always={false} km={km} />
          {goodsPart}
        </>
      )}
    </div>
  );
}
