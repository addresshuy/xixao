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
import { formatQty, missingQuality, OFFER_COLUMNS, PAY_TERMS, qualityLabel, REQUEST_COLUMNS, VEHICLES, type BuyRequest, type Offer } from "@/lib/market";
import { buyKind } from "@/lib/retail";
import { formatRating } from "@/lib/specialties";
import { getCurrentProfile } from "@/lib/supabase/server";
import { OfferForm } from "../../offer-form";
import { OfferRow, type OfferPerson } from "../../offer-row";
import { StatusButton } from "../../status-button";

const PERSON = "id, full_name, phone, rating_avg, rating_count";
type Buyer = OfferPerson & { vehicles: string[]; pay_terms: string[]; license_no: string | null; commune: string | null; haul_on: boolean; buy_truck: boolean | null; buy_kind: string | null; receive_place: string | null; receive_hours: string | null };
type Row = BuyRequest & { buyer: Buyer | null };
type OfferWithPeople = Offer & { buyer: OfferPerson | null; farmer: OfferPerson | null };

/** Chi tiết tin cần mua: yêu cầu chất lượng, thương lái là ai; chủ ruộng báo có hàng; thương lái xem các đề nghị. */
async function RequestDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ moi?: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { supabase, userId, profile } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  const { moi } = await searchParams;

  const { data } = await supabase
    .from("buy_requests")
    .select(`${REQUEST_COLUMNS}, buyer:profiles!buy_requests_buyer_id_fkey(${PERSON}, vehicles, pay_terms, license_no, commune, haul_on, buy_truck, buy_kind, receive_place, receive_hours)`)
    .eq("id", id)
    .maybeSingle();
  const r = data as unknown as Row | null;
  if (!r) notFound();
  const mine = r.buyer_id === userId;

  const { data: offerData } = await supabase
    .from("produce_offers")
    .select(`${OFFER_COLUMNS}, buyer:profiles!produce_offers_buyer_id_fkey(${PERSON}), farmer:profiles!produce_offers_farmer_id_fkey(${PERSON})`)
    .eq("request_id", r.id)
    .order("created_at", { ascending: false });
  const offers = (offerData ?? []) as unknown as OfferWithPeople[];

  // Chủ ruộng: so yêu cầu chất lượng với tin bán gần nhất của mình
  let missing: string[] = [];
  if (!mine && profile?.role === "farmer" && r.quality_req.length) {
    const { data: last } = await supabase.from("produce_listings").select("quality").eq("owner_id", userId).order("created_at", { ascending: false }).limit(1).maybeSingle();
    if (last) missing = missingQuality(r.quality_req, last.quality as string[]);
  }

  const [ranked] = rankByProximity(profile!, [r]);
  const distance = mine || !ranked ? null : formatDistance(ranked.km, ranked.sameCommune);
  const today = todayVN();
  const myPending = offers.find((o) => o.from_id === userId && o.status === "pending");
  const waiting = offers.filter((o) => o.status === "pending").length;
  const b = r.buyer;
  const place = r.receive_place ?? b?.receive_place;
  const hours = r.receive_hours ?? b?.receive_hours;

  return (
    <div className="flex flex-col gap-5">
      <Link href={mine ? "/cho/cua-toi" : "/cho/can-mua"} className="back">
        <Ico e="←" /> {mine ? "Đơn mua" : "Chợ"}
      </Link>
      {moi && mine && <p className="rounded-2xl bg-mint p-4 text-lg font-semibold text-brand-dark"><Ico e="✅" /> Đã đăng. Chủ ruộng đang trồng loại này gần bạn sẽ được báo.</p>}

      <RequestCard
        r={r}
        link={false}
        distance={distance}
        buyerName={mine ? null : b?.full_name}
        buyerRating={mine ? null : formatRating(b?.rating_avg, b?.rating_count)}
        missing={missing}
      >
        <div className="flex w-full flex-col gap-2 text-stone-800">
          {r.need_to && <p><Ico e="⏰" /> Mua tới {formatDateVN(r.need_to)}</p>}
          {place && <p><Ico e="🏠" /> Nhận hàng ở {place}</p>}
          {hours && <p><Ico e="⏰" /> Giờ nhận: {hours}</p>}
          <p><Ico e="📍" /> Thu mua quanh {r.commune}, trong {r.radius_km} cây số</p>
          {r.note && <p className="rounded-2xl bg-stone-50 p-3 whitespace-pre-line">{r.note}</p>}
          {missing.length > 0 && (
            <p className="rounded-2xl bg-amber-50 p-3 text-amber-950">
              <Ico e="⚠" /> Tin bán gần nhất của bạn chưa có: {missing.map(qualityLabel).join(", ")}. Bạn vẫn gửi được, nhưng nói rõ với thương lái nhé.
            </p>
          )}
        </div>
        {!mine && b && r.status === "open" && (
          <MarketContact toId={r.buyer_id} phone={b.phone} name={b.full_name} request={r.id} lot={`${[r.crop_label, r.variety].filter(Boolean).join(" ")}, ${formatQty(r.quantity_kg)}`} buying={false} />
        )}
        {mine && r.status === "open" && <StatusButton id={r.id} kind="request" to="closed" label="Đã đủ hàng" />}
        {mine && (r.status === "closed" || r.status === "expired") && <StatusButton id={r.id} kind="request" to="open" label="Cần mua tiếp" />}
      </RequestCard>

      {!mine && b && (
        <section className="card flex flex-col gap-1 text-stone-800">
          <h2 className="text-lg font-bold"><Ico e="🛻" /> Về người mua</h2>
          <p>
            <b>{b.full_name}</b>{b.commune ? `, ${b.commune}` : ""}
          </p>
          {b.buy_kind && <p>{buyKind(b.buy_kind)?.label} (tự khai)</p>}
          <p>{(r.truck ? r.truck === "buyer" : buyerHasTruck(b)) ? "Có xe tới ruộng lấy" : "Chưa có xe, bạn chở tới"}</p>
          {b.vehicles.length > 0 && <p>Xe: {b.vehicles.map((v) => VEHICLES.find((x) => x.value === v)?.label ?? v).join(", ")}</p>}
          {b.pay_terms.length > 0 && <p>Trả tiền: {b.pay_terms.map((v) => PAY_TERMS.find((x) => x.value === v)?.label ?? v).join(", ")}</p>}
          {b.license_no && <p>Giấy phép / MST: {b.license_no}</p>}
        </section>
      )}

      {mine ? (
        <section className="flex flex-col gap-3">
          <h2 className="text-xl font-bold"><Ico e="🧺" /> Chủ ruộng báo có hàng {waiting > 0 && <span className="text-amber-700">({waiting} chờ bạn trả lời)</span>}</h2>
          {offers.length === 0 && <p className="rounded-2xl bg-stone-50 p-4 text-stone-700">Chưa có ai báo có hàng. Khi có, app báo bạn ngay.</p>}
          {offers.map((o) => (
            <OfferRow key={o.id} o={o} viewerId={userId} other={o.farmer} />
          ))}
        </section>
      ) : (
        <>
          {offers.map((o) => (
            <OfferRow key={o.id} o={o} viewerId={userId} other={o.buyer} />
          ))}
          {r.status === "open" && profile?.role === "farmer" && (
            <details className="card" open={!!myPending} data-testid="offer-box">
              <summary className="flex min-h-12 cursor-pointer items-center text-lg font-semibold text-brand">Không gọi được? Nhắn giá</summary>
              <div className="pt-3">
              <OfferForm
              mode="sell"
              targetId={r.id}
              defaultPrice={myPending?.price_per_kg ?? r.price_max ?? r.price_min}
              defaultQtyKg={Number(myPending?.quantity_kg ?? r.quantity_kg)}
              defaultDate={myPending?.pickup_date ?? (r.need_from > today ? r.need_from : today)}
              today={today}
              editing={!!myPending}
              />
              </div>
            </details>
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
        <RequestDetail params={params} searchParams={searchParams as Promise<{ moi?: string }>} />
      </Suspense>
      <AppNav />
    </>
  );
}
