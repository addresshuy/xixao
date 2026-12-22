import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AppNav } from "@/components/app-nav";
import { ContactButtons } from "@/components/contact-buttons";
import { HaulerCard } from "@/components/hauler-card";
import { Loading } from "@/components/loading";
import { ReportButton } from "@/components/report-button";
import { formatDateVN, todayVN } from "@/lib/constants";
import { formatDistance, rankByProximity } from "@/lib/geo";
import { BID_COLUMNS, formatLoad, HAULER_COLUMNS, TRIP_COLUMNS, TRIP_STATUS, type HaulBid, type Hauler, type HaulTrip } from "@/lib/haul";
import { formatMoneyShort } from "@/lib/money";
import { formatRating } from "@/lib/specialties";
import { getCurrentProfile } from "@/lib/supabase/server";
import { cancelTrip, chooseBid, finishTrip, rateTrip, withdrawBid } from "../actions";
import { BidForm } from "./bid-form";

const money = (n: number | null | undefined) => (n == null ? null : formatMoneyShort(Number(n)));

function Stars({ trip, to, name, mine }: { trip: string; to: string; name: string; mine: number | null }) {
  return (
    <form action={rateTrip} className="flex flex-col gap-2 rounded-2xl bg-amber-50 p-3" data-testid="trip-rate">
      <input type="hidden" name="trip" value={trip} />
      <input type="hidden" name="to_id" value={to} />
      <p className="font-semibold">{mine ? `Bạn đã chấm ${name} ${mine} sao. Chấm lại:` : `Chấm sao ${name}:`}</p>
      <div className="flex gap-1" role="group" aria-label="Số sao">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} name="stars" value={n} aria-label={`${n} sao`} className={`h-12 flex-1 rounded-xl text-2xl ${mine && n <= mine ? "bg-amber-300" : "bg-white"}`}>
            ⭐
          </button>
        ))}
      </div>
    </form>
  );
}

/** Chi tiết chuyến: chủ hàng xem các xe muốn chở và chọn 1 xe; người có xe gửi "Tôi chở được". */
async function TripDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ moi?: string }> }) {
  const { supabase, userId, profile } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { moi } = await searchParams;
  const { data } = await supabase.from("haul_trips").select(TRIP_COLUMNS).eq("id", id).maybeSingle();
  const t = data as HaulTrip | null;
  if (!t) notFound();
  const mine = t.owner_id === userId;
  const { data: bidRows } = await supabase.from("haul_bids").select(BID_COLUMNS).eq("trip_id", id).order("created_at");
  const bids = (bidRows ?? []) as HaulBid[];
  const ids = [...new Set([t.owner_id, ...(t.driver_id ? [t.driver_id] : []), ...bids.map((b) => b.driver_id)])];
  const [{ data: people }, { data: rated }] = await Promise.all([
    supabase.from("profiles").select(HAULER_COLUMNS).in("id", ids),
    supabase.from("ratings").select("to_id, stars").eq("trip_id", id).eq("from_id", userId),
  ]);
  const person = (u: string | null) => ((people ?? []) as Hauler[]).find((p) => p.id === u) ?? null;
  const owner = person(t.owner_id);
  const driver = person(t.driver_id);
  const myBid = bids.find((b) => b.driver_id === userId) ?? null;
  const isDriver = t.driver_id === userId;
  const st = TRIP_STATUS[t.status] ?? TRIP_STATUS.open;
  const today = todayVN();
  const late = t.status === "open" && t.trip_date < today;
  const dist = (h: Hauler) => {
    const [r] = rankByProximity(t, [h]);
    return r ? formatDistance(r.km, r.sameCommune) : null;
  };
  const myStars = (to: string | null) => rated?.find((r) => r.to_id === to)?.stars ?? null;
  const pending = bids.filter((b) => b.status === "pending");

  return (
    <div className="flex flex-col gap-4">
      {moi && mine && <p className="rounded-2xl bg-mint p-3 font-semibold text-brand-dark" role="status">✅ Đã đăng. Người có xe quanh đây đã được báo.</p>}
      <div className="rounded-3xl bg-mint p-4">
        <div className="flex items-start justify-between gap-2">
          <h1 className="text-2xl font-extrabold">{t.goods}</h1>
          <span className={`shrink-0 rounded-full px-3 py-1 text-sm font-semibold ${st.cls}`} data-testid="trip-status">{late ? "Quá ngày" : st.label}</span>
        </div>
        {t.quantity_kg != null && <p className="text-lg">⚖️ {formatLoad(t.quantity_kg)}</p>}
        <p className="mt-2 text-lg">📍 {t.from_place}</p>
        <p className="text-lg">🏠 {t.to_place}</p>
        <p className="text-lg">📅 {formatDateVN(t.trip_date)}{t.trip_time ? ` · ${t.trip_time}` : ""}</p>
        {(t.need_helper || t.need_cover) && (
          <p className="mt-1 text-stone-800">Cần: {[t.need_helper && "phụ bốc xếp", t.need_cover && "bạt che"].filter(Boolean).join(", ")}</p>
        )}
        {t.price_offer != null && <p className="mt-1 text-lg">💵 Chủ hàng trả khoảng <b>{money(t.price_offer)}</b></p>}
        {!mine && owner && <p className="mt-1 text-stone-700">Chủ hàng: {owner.full_name} {formatRating(owner.rating_avg, owner.rating_count)}</p>}
      </div>
      {t.note && <p className="whitespace-pre-line text-lg">{t.note}</p>}

      {mine && t.status === "open" && (
        <section className="flex flex-col gap-3" data-testid="trip-bids">
          <h2 className="text-xl font-bold">{pending.length > 0 ? `${pending.length} xe muốn chở` : "Chưa có xe nhận"}</h2>
          {pending.length === 0 && <p className="rounded-2xl bg-stone-50 p-4 text-stone-700">Khi có người bấm “Tôi chở được”, app báo bạn ngay.</p>}
          {pending
            .map((b) => ({ b, h: person(b.driver_id) }))
            .filter((x): x is { b: HaulBid; h: Hauler } => !!x.h)
            .sort((a, b) => Number(b.h.haul_permit) - Number(a.h.haul_permit))
            .map(({ b, h }) => (
              <HaulerCard key={b.id} h={h} distance={dist(h)} price={money(b.price)} note={b.note}>
                <div className="flex gap-2">
                  <ContactButtons toId={h.id} phone={h.phone} />
                  <form action={chooseBid} className="flex flex-1">
                    <input type="hidden" name="bid" value={b.id} />
                    <button className="btn-primary">Chọn xe này</button>
                  </form>
                </div>
              </HaulerCard>
            ))}
          <p className="text-stone-600">Chọn xong, các xe khác được báo “đã có xe”. Giá do hai bên tự thỏa, tự trả với nhau.</p>
        </section>
      )}

      {(t.status === "booked" || t.status === "done") && driver && (mine || isDriver) && (
        <section className="flex flex-col gap-3" data-testid="trip-driver">
          {mine ? (
            <>
              <h2 className="text-xl font-bold">🚚 Xe đã chọn</h2>
              <HaulerCard h={driver} distance={dist(driver)} price={money(t.agreed_price)}>
                <div className="flex gap-2">
                  <ContactButtons toId={driver.id} phone={driver.phone} zalo />
                </div>
              </HaulerCard>
            </>
          ) : (
            <>
              <p className="rounded-2xl bg-green-50 p-4 text-lg font-semibold text-green-900">🎉 Chủ hàng đã chọn xe bạn{t.agreed_price ? ` · ${money(t.agreed_price)}` : ""}.</p>
              {owner && (
                <div className="flex gap-2">
                  <ContactButtons toId={owner.id} phone={owner.phone} zalo />
                </div>
              )}
            </>
          )}
          {mine && t.status === "booked" && (
            <form action={finishTrip}>
              <input type="hidden" name="trip" value={t.id} />
              <button className="btn-primary w-full">✅ Đã chở xong</button>
            </form>
          )}
          {t.status === "done" && mine && <Stars trip={t.id} to={driver.id} name={driver.full_name ?? "tài xế"} mine={myStars(driver.id)} />}
          {t.status === "done" && isDriver && owner && <Stars trip={t.id} to={owner.id} name={owner.full_name ?? "chủ hàng"} mine={myStars(owner.id)} />}
        </section>
      )}

      {mine && (t.status === "open" || t.status === "booked") && (
        <form action={cancelTrip} className="text-center">
          <input type="hidden" name="trip" value={t.id} />
          <button className="text-stone-500 underline">Huỷ chuyến, tôi không cần xe nữa</button>
        </form>
      )}

      {!mine && t.status === "open" && !late && (
        profile?.haul_on ? (
          <>
            <BidForm trip={t.id} price={myBid?.status === "pending" && myBid.price ? String(Math.round(myBid.price / 1000)) : ""} note={myBid?.status === "pending" ? (myBid.note ?? "") : ""} editing={myBid?.status === "pending"} />
            {owner && (
              <div className="flex gap-2">
                <ContactButtons toId={owner.id} phone={owner.phone} />
              </div>
            )}
            {myBid?.status === "pending" && (
              <form action={withdrawBid} className="text-center">
                <input type="hidden" name="trip" value={t.id} />
                <button className="text-stone-500 underline">Rút, tôi không chở được</button>
              </form>
            )}
          </>
        ) : (
          <div className="flex flex-col gap-2 rounded-3xl bg-amber-50 p-4 text-lg" data-testid="need-hauler">
            <p>Bạn có xe và muốn nhận chở chuyến này? Bật “Tôi nhận chở hàng thuê” trước nhé.</p>
            <Link href="/xe-cho/xe-cua-toi" className="min-h-13 rounded-full bg-brand px-5 py-3 text-center font-bold text-white">🚚 Xe của tôi</Link>
          </div>
        )
      )}
      {!mine && myBid?.status === "declined" && t.status !== "open" && <p className="rounded-2xl bg-stone-50 p-4">Chuyến này đã có xe khác. Lần sau nhé!</p>}
      {!mine && <ReportButton profileId={t.owner_id} what="chuyến này" market />}
    </div>
  );
}

export default function TripPage({ params, searchParams }: PageProps<"/xe-cho/[id]">) {
  return (
    <div className="flex flex-col gap-4 pt-4">
      <Link href="/xe-cho" className="back text-brand underline">← Xe chở hàng</Link>
      <Suspense fallback={<Loading />}>
        <TripDetail params={params} searchParams={searchParams as Promise<{ moi?: string }>} />
      </Suspense>
      <AppNav />
    </div>
  );
}
