import { Ico } from "@/components/ico";
import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AppNav } from "@/components/app-nav";
import { ExpertBadge } from "@/components/expert-badge";
import { Loading } from "@/components/loading";
import { MarketContact } from "@/components/market-contact";
import { TradeReviews } from "@/components/trade-reviews";
import { tradeStats } from "@/lib/buy-places";
import { formatDateVN, todayVN } from "@/lib/constants";
import { buyerHasTruck } from "@/lib/deal";
import { formatPriceRange, formatQty, OFFER_COLUMNS, photoUrl, qualityLabel, type Offer } from "@/lib/market";
import { formatMoneyShort, formatVND } from "@/lib/money";
import { placeName } from "@/lib/retail";
import { loadReviews } from "@/lib/reviews";
import type { Seed } from "@/lib/seed";
import { getCurrentProfile } from "@/lib/supabase/server";
import { offerAction } from "../../actions";
import { Row } from "../../don/[id]/parts";
import { FarmDiary, type Diary } from "../../farm-diary";
import { versus } from "../offer-card";
import { CheckPanel } from "./check-panel";

type Person = { id: string; full_name: string | null; phone: string | null; commune: string | null; district: string | null; expert: boolean; vehicles: string[]; haul_on: boolean; buy_truck: boolean | null; buy_kind: string | null; receive_place: string | null };
type Full = Offer & { buyer: Person | null; farmer: Person | null; request: { id: string; crop: string; crop_label: string; variety: string | null; price_min: number | null; price_max: number | null; quality_req: string[]; quality_note: string | null; truck: string | null } | null };
type PlotInfo = Seed & Diary & { variety: string | null; expected_kg: number | null };
const PERSON = "id, full_name, phone, commune, district, expert, vehicles, haul_on, buy_truck, buy_kind, receive_place";

/** Một lô hàng chủ ruộng chào cho nơi mua: bên mua coi giống, lịch sử trồng, hẹn coi hàng rồi chốt giá. */
async function OfferDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ moi?: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { supabase, userId } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  const { data } = await supabase
    .from("produce_offers")
    .select(`${OFFER_COLUMNS}, buyer:profiles!produce_offers_buyer_id_fkey(${PERSON}), farmer:profiles!produce_offers_farmer_id_fkey(${PERSON}), request:buy_requests(id, crop, crop_label, variety, price_min, price_max, quality_req, quality_note, truck)`)
    .eq("id", id)
    .maybeSingle();
  const o = data as unknown as Full | null;
  if (!o || (o.buyer_id !== userId && o.farmer_id !== userId)) notFound();
  if (!o.request) redirect(o.listing_id ? `/cho/${o.listing_id}` : "/cho/cua-toi");
  if (!["pending", "declined", "withdrawn", "expired"].includes(o.status)) redirect(`/cho/don/${o.id}`);
  const { moi } = await searchParams;
  const buying = o.buyer_id === userId;
  const r = o.request;
  const [{ data: plot }, reviews, stats] = await Promise.all([
    o.plot_id ? supabase.rpc("offer_plot", { p_offer: o.id }) : Promise.resolve({ data: null }),
    buying ? loadReviews(supabase, o.farmer_id, "ban") : Promise.resolve(null),
    buying ? tradeStats(supabase, [o.farmer_id]) : Promise.resolve(null),
  ]);
  const info = plot as PlotInfo | null;
  const title = [r.crop_label, r.variety].filter(Boolean).join(" ");
  const place = o.buyer ? placeName(o.buyer) : "Người mua";
  const seller = o.farmer?.full_name ?? "Chủ ruộng";
  const open = o.status === "pending";
  const v = buying ? versus(o.price_per_kg, r) : null;
  const lot = `${title}, ${formatQty(o.quantity_kg)}`;

  return (
    <div className="flex flex-col gap-4 pt-4">
      <Link href={buying ? "/thu-mua/chao" : "/cho/cua-toi?tab=dang"} className="back"><Ico e="←" /> {buying ? "Hàng được chào" : "Đơn bán"}</Link>
      {moi && !buying && open && <p className="rounded-2xl bg-mint p-4 text-lg font-semibold text-brand-dark" role="status"><Ico e="✅" /> Đã gửi cho {place}. Họ hẹn coi hàng là app báo bạn ngay.</p>}
      <header>
        <p className="font-semibold text-stone-700">{buying ? `${seller}${o.farmer?.commune ? `, ${o.farmer.commune}` : ""} chào bán` : `Bạn chào ${place}`} {buying && o.farmer?.expert && <ExpertBadge />}</p>
        <h1 className="text-3xl leading-tight font-extrabold text-brand">{title}</h1>
      </header>

      {o.status === "declined" && (
        <section className="flex flex-col gap-2 rounded-3xl border border-amber-300 bg-amber-50 p-4" data-testid="declined">
          <h2 className="text-xl font-bold">{buying ? "Bạn không nhận lô này" : `${place} không nhận lô này`}</h2>
          {o.check_miss.length > 0 && <p>Chưa đạt: <b>{o.check_miss.map(qualityLabel).join(", ")}</b></p>}
          {o.check_note && <p>Lý do: {o.check_note}</p>}
          {!buying && !o.check_note && !o.check_miss.length && <p>Họ không ghi lý do. Bạn gọi hỏi thêm nhé.</p>}
          {!buying && <Link href={`/cho/thu-mua?loai=${encodeURIComponent(r.crop === "khac" ? `x:${r.crop_label}` : r.crop)}`} className="btn-soft">Xem nơi khác đang mua</Link>}
        </section>
      )}
      {o.status === "withdrawn" && <p className="rounded-2xl bg-stone-100 p-4 text-lg font-bold">Lời chào này đã rút lại.</p>}
      {open && o.check_state === "hen" && o.check_on && (
        <section className="flex flex-col gap-1 rounded-3xl bg-mint p-4" data-testid="check-date">
          <h2 className="text-xl font-bold text-brand-dark"><Ico e="📅" /> Hẹn coi hàng {formatDateVN(o.check_on).toLowerCase()}</h2>
          <p>{o.check_at_farm ? (buying ? "Bạn tới ruộng coi." : `${place} tới ruộng coi.`) : buying ? "Chủ ruộng đem mẫu tới cho bạn." : `Bạn đem mẫu tới ${o.buyer?.receive_place ?? place}.`}</p>
          {o.check_note && <p>{o.check_note}</p>}
        </section>
      )}

      <section className="card flex flex-col gap-2">
        <Row k={buying ? "Giá họ muốn bán" : "Giá bạn muốn bán"} v={`${formatVND(o.price_per_kg)} một ký`} big tone="text-brand-dark" />
        <Row k="Giá đang ghi mua" v={formatPriceRange(r.price_min, r.price_max).replace(" đến ", " tới ")} />
        {v && <p className="text-stone-700">{v[0].toUpperCase() + v.slice(1)}.</p>}
        <Row k="Sản lượng" v={formatQty(o.quantity_kg)} />
        <Row k="Ngày có hàng" v={formatDateVN(o.pickup_date)} />
        <Row k="Khoảng" v={formatMoneyShort(o.price_per_kg * Number(o.quantity_kg))} />
        {info?.expected_kg != null && <Row k="Cả thửa ước thu" v={formatQty(info.expected_kg)} />}
        {o.terms && <p className="rounded-2xl bg-stone-50 p-3 whitespace-pre-line">{o.terms}</p>}
      </section>
      {o.photos.length > 0 && (
        <div className="grid grid-cols-3 gap-2" data-testid="lot-photos">
          {o.photos.map((p, i) => (
            <a key={p} href={photoUrl(p)} target="_blank" rel="noopener noreferrer" aria-label={`Xem to hình lô hàng ${i + 1}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photoUrl(p)} alt={`Hình lô hàng ${i + 1}`} className="aspect-square w-full rounded-2xl object-cover" />
            </a>
          ))}
        </div>
      )}

      {info ? (
        <FarmDiary listingId="" seed={info} variety={info.variety} diary={info} crop={r.crop} readyFrom={o.pickup_date} mine={false} plotId={o.plot_id} />
      ) : (
        <p className="rounded-2xl bg-stone-50 p-4 text-stone-700">{buying ? "Lô này không ghi thửa ruộng, nên chưa có giống và lịch sử trồng. Coi hàng thì hỏi thêm nhé." : "Bạn chưa ghi hàng lấy từ thửa nào. Ghi thêm thì bên mua coi được giống và lịch sử trồng."}</p>
      )}

      {buying && open && (
        <CheckPanel
          id={o.id}
          today={todayVN()}
          price={o.price_per_kg}
          kg={Number(o.quantity_kg)}
          date={o.pickup_date}
          booked={o.check_state === "hen"}
          needs={r.quality_req.map((x) => ({ value: x, label: qualityLabel(x) }))}
          standard={r.quality_note}
          truck={r.truck === "farmer" || r.truck === "buyer" ? r.truck : buyerHasTruck(o.buyer) ? "buyer" : "farmer"}
        />
      )}
      {(buying ? o.farmer : o.buyer) && (open || o.status === "declined") && (
        <section className="flex flex-col gap-2">
          <h2 className="text-lg font-bold">Gọi {buying ? seller : place}</h2>
          <MarketContact toId={buying ? o.farmer_id : o.buyer_id} phone={(buying ? o.farmer : o.buyer)!.phone} name={buying ? seller : place} request={r.id} lot={lot} buying={buying} />
        </section>
      )}
      {buying && reviews && stats && <TradeReviews r={reviews} deals={stats(o.farmer_id)} who="người mua" />}
      {!buying && open && (
        <div className="flex flex-col gap-1">
          <Link href={`/cho/can-mua/${r.id}?sua=1`} className="btn-soft">Sửa giá, số ký, hình</Link>
          <form action={offerAction} className="flex">
            <input type="hidden" name="offer_id" value={o.id} />
            <input type="hidden" name="act" value="cancel" />
            <button className="w-full py-3 text-stone-600 underline">Rút lại, không bán nữa</button>
          </form>
        </div>
      )}
      {!buying && !open && <Link href={`/cho/can-mua/${r.id}`} className="btn-primary">Chào lại lô khác</Link>}
    </div>
  );
}

export default function OfferPage({ params, searchParams }: PageProps<"/cho/chao/[id]">) {
  return (
    <>
      <Suspense fallback={<Loading />}>
        <OfferDetail params={params} searchParams={searchParams as Promise<{ moi?: string }>} />
      </Suspense>
      <AppNav />
    </>
  );
}
