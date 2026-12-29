import { Ico } from "@/components/ico";
import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AppNav } from "@/components/app-nav";
import { MarketContact } from "@/components/market-contact";
import { RequestCard } from "@/components/listing-card";
import { Loading } from "@/components/loading";
import { ReportButton } from "@/components/report-button";
import { formatDateVN, todayVN } from "@/lib/constants";
import { buyerHasTruck } from "@/lib/deal";
import { formatDistance, rankByProximity } from "@/lib/geo";
import { formatQty, OFFER_COLUMNS, REQUEST_COLUMNS, type BuyRequest, type Offer } from "@/lib/market";
import { marketKey } from "@/lib/market-crops";
import { buyKind, placeName } from "@/lib/retail";
import { formatRating } from "@/lib/specialties";
import { getCurrentProfile } from "@/lib/supabase/server";
import { priceAge } from "@/lib/supplies";
import { OfferCard, type OfferSeller } from "../../chao/offer-card";
import { StatusButton } from "../../status-button";
import { SendOfferForm, type OfferPlot } from "./send-offer-form";

type Buyer = { id: string; full_name: string | null; phone: string | null; district: string | null; rating_avg: number | null; rating_count: number | null; vehicles: string[]; haul_on: boolean; buy_truck: boolean | null; buy_kind: string | null; receive_place: string | null; receive_hours: string | null };
type Row = BuyRequest & { buyer: Buyer | null };

/** Một loại đang được mua: giá, cần bao nhiêu, yêu cầu gì; chủ ruộng chào hàng ngay ở đây, bên mua xem ai đã chào. */
async function RequestDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ moi?: string; sua?: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { supabase, userId, profile } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  const { moi, sua } = await searchParams;
  const farmer = profile?.role === "farmer";
  const [{ data }, { data: offerData }, { data: plotData }] = await Promise.all([
    supabase.from("buy_requests").select(`${REQUEST_COLUMNS}, buyer:profiles!buy_requests_buyer_id_fkey(id, full_name, phone, district, rating_avg, rating_count, vehicles, haul_on, buy_truck, buy_kind, receive_place, receive_hours)`).eq("id", id).maybeSingle(),
    supabase.from("produce_offers").select(`${OFFER_COLUMNS}, farmer:profiles!produce_offers_farmer_id_fkey(id, full_name, commune, rating_avg, rating_count, expert)`).eq("request_id", id).order("created_at", { ascending: false }),
    farmer ? supabase.from("plots").select("id, name, crop, crop_name, harvest_date, expected_kg, seed_from, seed_times").eq("owner_id", userId).eq("status", "growing").order("harvest_date").limit(30) : Promise.resolve({ data: [] }),
  ]);
  const r = data as unknown as Row | null;
  if (!r) notFound();
  const mine = r.buyer_id === userId;
  const offers = (offerData ?? []) as unknown as (Offer & { farmer: OfferSeller | null })[];
  const pending = offers.find((o) => o.from_id === userId && o.status === "pending");
  if (pending && sua !== "1") redirect(`/cho/chao/${pending.id}`);

  const [ranked] = rankByProximity(profile!, [r]);
  const distance = mine || !ranked ? null : formatDistance(ranked.km, ranked.sameCommune);
  const today = todayVN();
  const b = r.buyer;
  const name = b ? placeName(b) : "Người mua";
  const place = r.receive_place ?? b?.receive_place;
  const hours = r.receive_hours ?? b?.receive_hours;
  const key = marketKey(r.crop, r.crop_label);
  const plots = ((plotData ?? []) as (OfferPlot & { crop: string; crop_name: string | null })[]).filter((x) => marketKey(x.crop, x.crop_name) === key);
  const live = offers.filter((o) => o.status === "pending");
  const back = mine ? "/thu-mua" : b?.buy_kind ? `/cho/thu-mua/${r.buyer_id}` : "/cho/thu-mua";

  return (
    <div className="flex flex-col gap-5">
      <Link href={back} className="back"><Ico e="←" /> {mine ? "Quầy thu mua" : b?.buy_kind ? name : "Nơi thu mua"}</Link>
      {moi && mine && <p className="rounded-2xl bg-mint p-4 text-lg font-semibold text-brand-dark"><Ico e="✅" /> Đã lên bảng giá. Chủ ruộng đang trồng loại này gần bạn sẽ được báo.</p>}

      <RequestCard r={r} link={false} distance={distance} buyerName={mine ? null : name} buyerRating={mine ? null : formatRating(b?.rating_avg, b?.rating_count)}>
        <div className="flex w-full flex-col gap-2 text-stone-800">
          <p className="text-stone-600">Giá {priceAge(r.price_at)}</p>
          {b?.buy_kind && !mine && <p><Ico e={buyKind(b.buy_kind)!.icon} /> {buyKind(b.buy_kind)!.label} (tự khai)</p>}
          {r.need_to && <p><Ico e="⏰" /> Mua tới {formatDateVN(r.need_to)}</p>}
          {place && <p><Ico e="🏠" /> Nhận hàng ở {place}</p>}
          {hours && <p><Ico e="⏰" /> Giờ nhận: {hours}</p>}
          <p><Ico e="🚚" /> {(r.truck ? r.truck === "buyer" : buyerHasTruck(b)) ? "Có xe tới ruộng lấy" : "Chưa có xe, chủ ruộng chở tới"}</p>
          {r.note && <p className="rounded-2xl bg-stone-50 p-3 whitespace-pre-line">{r.note}</p>}
        </div>
        {mine && r.status !== "hidden" && <Link href={`/cho/can-mua/moi?sua=${r.id}`} className="btn-soft w-full">Sửa giá, số lượng, yêu cầu</Link>}
        {mine && r.status === "open" && <StatusButton id={r.id} kind="request" to="closed" label="Đủ hàng, thôi mua" />}
        {mine && (r.status === "closed" || r.status === "expired") && <StatusButton id={r.id} kind="request" to="open" label="Mua tiếp" />}
      </RequestCard>

      {mine ? (
        <section className="flex flex-col gap-3">
          <h2 className="text-xl font-bold"><Ico e="🧺" /> Bà con chào hàng {live.length > 0 && <span className="text-amber-700">({live.length} chờ, tổng {formatQty(live.reduce((s, o) => s + Number(o.quantity_kg), 0))})</span>}</h2>
          {offers.length === 0 && <p className="rounded-2xl bg-stone-50 p-4 text-stone-700">Chưa có ai chào hàng. Khi có, app báo bạn ngay.</p>}
          {offers.map((o) => <OfferCard key={o.id} o={o} title={r.crop_label} seller={o.farmer} listed={r} />)}
        </section>
      ) : (
        <>
          {r.status === "open" && farmer && (
            <SendOfferForm
              key={pending ? `${pending.id}-${pending.price_per_kg}-${pending.quantity_kg}` : "moi"}
              requestId={r.id}
              place={name}
              crop={r.crop_label}
              listed={{ min: r.price_min, max: r.price_max }}
              plots={plots}
              today={today}
              from={r.need_from > today ? r.need_from : today}
              old={pending ? { price: pending.price_per_kg, kg: Number(pending.quantity_kg), date: pending.pickup_date, terms: pending.terms, plot: pending.plot_id, photos: pending.photos } : null}
            />
          )}
          {r.status !== "open" && <p className="rounded-2xl bg-stone-50 p-4 text-lg">Nơi này đã đủ hàng loại này. <Link href={`/cho/thu-mua?loai=${encodeURIComponent(key)}`} className="font-semibold text-brand underline">Xem nơi khác đang mua</Link></p>}
          {b && r.status === "open" && (
            <section className="flex flex-col gap-2">
              <h2 className="text-lg font-bold">Muốn hỏi trước thì gọi</h2>
              <MarketContact toId={r.buyer_id} phone={b.phone} name={name} request={r.id} lot={`${[r.crop_label, r.variety].filter(Boolean).join(" ")}, ${formatQty(r.quantity_kg)}`} buying={false} />
            </section>
          )}
          {offers.filter((o) => o.status !== "pending").length > 0 && (
            <section className="flex flex-col gap-3">
              <h2 className="text-xl font-bold">Lần trước bạn chào</h2>
              {offers.filter((o) => o.status !== "pending").slice(0, 5).map((o) => <OfferCard key={o.id} o={o} title={r.crop_label} seller={null} listed={r} />)}
            </section>
          )}
          <ReportButton requestId={r.id} profileId={r.buyer_id} what="tin này" market />
        </>
      )}
    </div>
  );
}

export default function RequestPage({ params, searchParams }: PageProps<"/cho/can-mua/[id]">) {
  return (
    <>
      <Suspense fallback={<Loading />}>
        <RequestDetail params={params} searchParams={searchParams as Promise<{ moi?: string; sua?: string }>} />
      </Suspense>
      <AppNav />
    </>
  );
}
