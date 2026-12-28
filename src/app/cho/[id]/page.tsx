import { Ico } from "@/components/ico";
import { contactPhone } from "@/lib/help";
import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AppNav } from "@/components/app-nav";
import { MarketContact } from "@/components/market-contact";
import { ListingCard } from "@/components/listing-card";
import { Loading } from "@/components/loading";
import { ReportButton } from "@/components/report-button";
import { formatDateVN, todayVN } from "@/lib/constants";
import { formatDistance, rankByProximity } from "@/lib/geo";
import { formatQty, LISTING_COLUMNS, OFFER_COLUMNS, photoUrl, type Listing, type Offer } from "@/lib/market";
import { formatRating } from "@/lib/specialties";
import { getCurrentProfile } from "@/lib/supabase/server";
import { OfferForm } from "../offer-form";
import { OfferRow, type OfferPerson } from "../offer-row";
import { StatusButton } from "../status-button";
import { FarmDiary } from "../farm-diary";
import { BuyersNear, NeedTruckBanner } from "./buyers-near";

const PERSON = "id, full_name, phone, rating_avg, rating_count, expert";
type Row = Listing & { owner: OfferPerson | null };
type OfferWithPeople = Offer & { buyer: OfferPerson | null; farmer: OfferPerson | null };

/** Chi tiết tin bán: ảnh, giá, chất lượng; thương lái gửi giá; chủ tin xem và trả lời các đề nghị. */
async function ListingDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ moi?: string; xe?: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { supabase, userId, profile } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  const { moi, xe } = await searchParams;

  const { data } = await supabase
    .from("produce_listings")
    .select(`${LISTING_COLUMNS}, owner:profiles!produce_listings_owner_id_fkey(${PERSON})`)
    .eq("id", id)
    .maybeSingle();
  const l = data as unknown as Row | null;
  if (!l) notFound();
  const mine = l.owner_id === userId;

  const { data: offerData } = await supabase
    .from("produce_offers")
    .select(`${OFFER_COLUMNS}, buyer:profiles!produce_offers_buyer_id_fkey(${PERSON}), farmer:profiles!produce_offers_farmer_id_fkey(${PERSON})`)
    .eq("listing_id", l.id)
    .order("created_at", { ascending: false });
  const offers = (offerData ?? []) as unknown as OfferWithPeople[];
  const { data: diary } = l.plot_id ? await supabase.rpc("listing_inputs", { p_listing: l.id }) : { data: null };

  const [ranked] = rankByProximity(profile!, [l]);
  const distance = mine || !ranked ? null : formatDistance(ranked.km, ranked.sameCommune);
  const today = todayVN();
  const lot = `${[l.crop_label, l.variety].filter(Boolean).join(" ")}, ${formatQty(l.quantity_kg)}`;
  const myPending = offers.find((o) => o.from_id === userId && o.status === "pending");
  const waiting = offers.filter((o) => o.status === "pending").length;

  return (
    <div className="flex flex-col gap-5">
      <Link href={mine ? "/cho/cua-toi" : "/cho"} className="back">
        <Ico e="←" /> {mine ? "Đơn bán" : "Chợ"}
      </Link>
      {moi && mine && <p className="rounded-2xl bg-mint p-4 text-lg font-semibold text-brand-dark"><Ico e="✅" /> Đã đăng bán. Chợ, bách hoá gần bạn sẽ được báo.</p>}

      {l.photos.length > 0 && (
        <div className="-mx-5 flex snap-x gap-2 overflow-x-auto px-5 [scrollbar-width:none]">
          {l.photos.map((p, i) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={p} src={photoUrl(p)} alt={`Ảnh hàng ${i + 1}`} className="h-64 w-[85%] shrink-0 snap-center rounded-3xl object-cover" />
          ))}
        </div>
      )}

      <ListingCard
        l={{ ...l, photos: [] }}
        link={false}
        distance={distance}
        ownerName={mine ? null : l.owner?.full_name}
        ownerRating={mine ? null : formatRating(l.owner?.rating_avg, l.owner?.rating_count)}
        ownerExpert={!mine && !!l.owner?.expert}
      >
        <div className="flex w-full flex-col gap-2 text-stone-800">
          {l.ready_to && <p><Ico e="⏰" /> Bán tới {formatDateVN(l.ready_to)}</p>}
          {l.min_order_kg != null && <p><Ico e="📦" /> Mỗi lần bán ít nhất {formatQty(l.min_order_kg)}</p>}
          {l.note && <p className="rounded-2xl bg-stone-50 p-3 whitespace-pre-line">{l.note}</p>}
          {l.lat != null && l.lng != null && !mine && (
            <a href={`https://www.google.com/maps/dir/?api=1&destination=${l.lat},${l.lng}`} target="_blank" rel="noopener noreferrer" className="font-semibold text-brand underline">
              <Ico e="🗺" /> Xem đường tới chỗ lấy hàng
            </a>
          )}
        </div>
        {!mine && l.owner && l.status === "open" && (
          <MarketContact toId={l.owner_id} phone={contactPhone(l.for_phone, l.owner.phone) ?? null} name={l.owner.full_name} listing={l.id} lot={lot} buying />
        )}
        {mine && l.status === "open" && <StatusButton id={l.id} kind="listing" to="sold" label="Đã bán hết" />}
        {mine && (l.status === "sold" || l.status === "expired") && <StatusButton id={l.id} kind="listing" to="open" label="Mở bán lại" />}
      </ListingCard>

      <FarmDiary listingId={l.id} seed={l} variety={l.variety} diary={diary} crop={l.crop} readyFrom={l.ready_from > today ? l.ready_from : today} mine={mine} plotId={l.plot_id} />

      {mine ? (
        <section className="flex flex-col gap-3">
          <h2 className="text-xl font-bold"><Ico e="💰" /> Ai hỏi mua {waiting > 0 && <span className="text-amber-700">({waiting} chờ bạn trả lời)</span>}</h2>
          {offers.length === 0 && <p className="rounded-2xl bg-stone-50 p-4 text-stone-700">Chưa có ai hỏi mua. Có người gọi hay nhắn giá, app báo bạn ngay.</p>}
          {offers.map((o) => (
            <OfferRow key={o.id} o={o} viewerId={userId} other={o.buyer} />
          ))}
          <NeedTruckBanner supabase={supabase} listingId={l.id} />
        </section>
      ) : null}
      {mine && l.status === "open" && (
        <BuyersNear supabase={supabase} l={l} lot={lot} tab={xe === "khong" || xe === "co" ? xe : "tat-ca"} offered={new Set(offers.map((o) => o.buyer_id))} />
      )}
      {!mine && (
        <>
          {offers.map((o) => (
            <OfferRow key={o.id} o={o} viewerId={userId} other={o.farmer} />
          ))}
          {l.status === "open" && profile?.role === "buyer" && (
            <details className="card" open={!!myPending} data-testid="offer-box">
              <summary className="flex min-h-12 cursor-pointer items-center text-lg font-semibold text-brand">Không gọi được? Nhắn giá</summary>
              <div className="pt-3">
              <OfferForm
              targetId={l.id}
              defaultPrice={myPending?.price_per_kg ?? l.price_per_kg}
              defaultQtyKg={Number(myPending?.quantity_kg ?? l.quantity_kg)}
              defaultDate={myPending?.pickup_date ?? (l.ready_from > today ? l.ready_from : today)}
              today={today}
              editing={!!myPending}
              />
              </div>
            </details>
          )}
          {l.status === "open" && profile?.role !== "buyer" && (
            <p className="rounded-2xl bg-stone-50 p-4 text-stone-700">Mua hàng cho chợ, siêu thị, bách hoá? Đổi sang “Chợ, bách hoá” trong mục Tôi thì chốt giá, cân hàng được trên app.</p>
          )}
          <ReportButton listingId={l.id} profileId={l.owner_id} what="tin này" market />
        </>
      )}
    </div>
  );
}

export default function ListingPage({ params, searchParams }: PageProps<"/cho/[id]">) {
  return (
    <>
      <Suspense fallback={<Loading />}>
        <ListingDetail params={params} searchParams={searchParams as Promise<{ moi?: string; xe?: string }>} />
      </Suspense>
      <AppNav />
    </>
  );
}
