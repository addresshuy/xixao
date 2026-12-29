import { Check, CircleCheck, MapPin, Pencil } from "lucide-react";
import { Ico, Txt } from "@/components/ico";
import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AppNav } from "@/components/app-nav";
import { ContactButtons } from "@/components/contact-buttons";
import { BusyList } from "@/components/slot-fields";
import { TripContact } from "@/components/trip-contact";
import { Row } from "../../cho/don/[id]/parts";
import { HaulerCard } from "@/components/hauler-card";
import { Loading } from "@/components/loading";
import { TileSheet } from "@/components/tile-sheet";
import { ReportButton } from "@/components/report-button";
import { dayMonth, formatDateFull, formatDateVN, todayVN } from "@/lib/constants";
import { formatDistance, rankByProximity } from "@/lib/geo";
import { BID_COLUMNS, formatLoad, HAULER_COLUMNS, TRIP_COLUMNS, TRIP_STATUS, tripTitle, vehicleLine, type HaulBid, type Hauler, type HaulTrip } from "@/lib/haul";
import { loadBusy } from "@/lib/lich-ban";
import { lunarShort } from "@/lib/lunar";
import { formatMoneyShort, formatVND } from "@/lib/money";
import { formatRating } from "@/lib/specialties";
import { getCurrentProfile } from "@/lib/supabase/server";
import { cancelTrip, chooseBid, closeTrip, finishTrip, rateTrip, rejectClaim, withdrawBid } from "../actions";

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
            <Ico e="⭐" />
          </button>
        ))}
      </div>
    </form>
  );
}

/** Chi tiết chuyến: người có xe gọi chủ hàng rồi ghi giá; chủ hàng bấm "Đúng rồi" là chuyến tự đóng. */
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
  const [{ data: people }, { data: rated }, { data: delivery }] = await Promise.all([
    supabase.from("profiles").select(HAULER_COLUMNS).in("id", ids),
    supabase.from("ratings").select("to_id, stars").eq("trip_id", id).eq("from_id", userId),
    // Chỉ nơi mua và xe đã hẹn đọc được
    mine || t.driver_id === userId ? supabase.from("deliveries").select("id").eq("trip_id", id).neq("state", "huy").maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const person = (u: string | null) => ((people ?? []) as Hauler[]).find((p) => p.id === u) ?? null;
  const owner = person(t.owner_id);
  const driver = person(t.driver_id);
  const myBid = bids.find((b) => b.driver_id === userId) ?? null;
  const isDriver = t.driver_id === userId;
  // Người có xe coi chuyến còn trống: ngày đó mình đã hẹn gì chưa
  const busy = !mine && !isDriver && t.status === "open" && t.trip_date >= todayVN() ? (await loadBusy(supabase, userId, t.trip_date, t.trip_date)).filter((x) => x.sure && x.ref !== `trip:${id}`) : [];
  const st = TRIP_STATUS[t.status] ?? TRIP_STATUS.open;
  const today = todayVN();
  const late = t.status === "open" && t.trip_date < today;
  const dist = (h: Hauler) => {
    const [r] = rankByProximity(t, [h]);
    return r ? formatDistance(r.km, r.sameCommune) : null;
  };
  const myStars = (to: string | null) => rated?.find((r) => r.to_id === to)?.stars ?? null;
  const pending = bids.filter((b) => b.status === "pending");
  const offers = pending
    .map((b) => ({ b, h: person(b.driver_id) }))
    .filter((x): x is { b: HaulBid; h: Hauler } => !!x.h)
    .sort((a, b) => Number(b.h.haul_permit) - Number(a.h.haul_permit));

  return (
    <div className="flex flex-col gap-4">
      {moi && mine && <p className="rounded-2xl bg-mint p-3 font-semibold text-brand-dark" role="status"><Ico e="✅" /> Đã đăng. Người có xe quanh đây đã được báo.</p>}
      {mine && t.status === "open" && offers.filter(({ b }) => b.claimed_at).map(({ b, h }) => (
        <section key={b.id} className="flex flex-col gap-2.5 rounded-3xl border border-amber-300 bg-amber-50 p-4" data-testid="confirm-trip">
          <div>
            <p className="font-semibold text-stone-700">{h.full_name ?? "Người có xe"} ghi là đã nhận chở</p>
            <h2 className="text-2xl leading-tight font-extrabold text-brand-dark">Đúng như đã nói không?</h2>
          </div>
          <Row k="Hàng" v={tripTitle(t)} />
          <Row k="Giá cả chuyến" v={formatVND(Number(b.price ?? 0))} big tone="text-brand-dark" />
          <Row k="Tới lấy" v={`${b.trip_time ? `${b.trip_time}, ` : ""}${dayMonth(b.trip_date ?? t.trip_date)}, ${lunarShort(b.trip_date ?? t.trip_date)}`} />
          <Row k="Trả tiền" v={b.pay_later ? "Trả sau" : "Giao xong trả"} />
          <p className="flex justify-between gap-3"><span className="text-stone-600">Xe</span><b className="text-right"><Txt t={vehicleLine(h)} /></b></p>
          <form action={chooseBid}>
            <input type="hidden" name="bid" value={b.id} />
            <button className="btn-primary"><Check aria-hidden className="h-6 w-6" /> Đúng rồi</button>
          </form>
          <form action={rejectClaim}>
            <input type="hidden" name="bid" value={b.id} />
            <button className="btn-soft w-full"><Pencil aria-hidden className="h-6 w-6" /> Chưa đúng, để họ sửa lại</button>
          </form>
          <ContactButtons toId={h.id} phone={h.phone} again />
          <p className="rounded-2xl bg-mint p-3 text-brand-dark">Bấm Đúng rồi thì tin tìm xe tự đóng, người khác khỏi gọi nữa. Chở xong, tiền chở tự ghi vào phần chi của bạn.</p>
        </section>
      ))}
      <div className="rounded-3xl bg-mint p-4">
        <div className="flex items-start justify-between gap-2">
          <h1 className="text-2xl font-extrabold">{t.goods}</h1>
          <span className={`shrink-0 rounded-full px-3 py-1 text-sm font-semibold ${st.cls}`} data-testid="trip-status">{late ? "Quá ngày" : t.status === "done" && !t.driver_id ? "Đã có xe" : st.label}</span>
        </div>
        {t.quantity_kg != null && <p className="text-lg"><Ico e="⚖" /> {formatLoad(t.quantity_kg)}</p>}
        <p className="mt-2 text-lg"><Ico e="📍" /> {t.from_place}</p>
        <p className="text-lg"><Ico e="🏠" /> {t.to_place}</p>
        <p className="text-lg"><Ico e="📅" /> {formatDateVN(t.trip_date)}{t.trip_time ? `, ${t.trip_time.toLowerCase()}` : ""} ({lunarShort(t.trip_date)})</p>
        {(t.need_helper || t.need_cover) && (
          <p className="mt-1 text-stone-800">Cần: {[t.need_helper && "phụ bốc xếp", t.need_cover && "bạt che"].filter(Boolean).join(", ")}</p>
        )}
        {t.price_offer != null && <p className="mt-1 text-lg"><Ico e="💵" /> Chủ hàng trả khoảng <b>{money(t.price_offer)}</b></p>}
        {mine && t.status === "open" && (
          <div className="mt-3 [&_.btn-soft]:bg-white!">
            <TileSheet variant="button" icon="✔" label="Tôi đã có xe" title="Xe nào chở cho bạn?">
              {offers.map(({ b, h }) => (
                <form key={b.id} action={chooseBid} data-close-sheet>
                  <input type="hidden" name="bid" value={b.id} />
                  <button className="btn-soft w-full">
                    {h.full_name ?? "Người có xe"}
                    {b.price ? `, ${money(b.price)}` : ""}
                  </button>
                </form>
              ))}
              <form action={closeTrip} data-close-sheet>
                <input type="hidden" name="trip" value={t.id} />
                <button className="btn-line w-full">Xe khác, không có trên app</button>
              </form>
              <p className="text-stone-600">Các xe còn lại được báo là chuyến này đã có xe.</p>
            </TileSheet>
          </div>
        )}
        {!mine && owner && <p className="mt-1 text-stone-700">Chủ hàng: {owner.full_name} {formatRating(owner.rating_avg, owner.rating_count)}</p>}
      </div>
      {delivery && <Link href={`/giao-hang/${delivery.id}`} className="btn-soft" data-testid="trip-stops"><MapPin aria-hidden className="h-6 w-6" /> Xem từng chỗ lấy hàng</Link>}
      {t.note && <p className="whitespace-pre-line text-lg">{t.note}</p>}

      {mine && t.status === "open" && (
        <section className="flex flex-col gap-3" data-testid="trip-bids">
          <h2 className="text-xl font-bold">{pending.length > 0 ? `${pending.length} xe đã gọi bạn` : "Chưa có xe nào gọi"}</h2>
          {pending.length === 0 && <p className="rounded-2xl bg-stone-50 p-4 text-stone-700">Có xe gọi là app báo bạn ngay, có tên, số điện thoại và loại xe.</p>}
          {offers.map(({ b, h }) => (
              <HaulerCard key={b.id} h={h} distance={dist(h)} price={money(b.price)} note={b.note}>
                <ContactButtons toId={h.id} phone={h.phone} />
              </HaulerCard>
            ))}
          <p className="text-stone-600">Hẹn được xe nào thì họ ghi giá, bạn bấm “Đúng rồi”. Hoặc bấm “Tôi đã có xe” ở trên. Giá do hai bên tự thoả, tự trả với nhau.</p>
        </section>
      )}

      {mine && t.status === "done" && !driver && <p className="rounded-2xl bg-mint p-4 text-lg font-semibold text-brand-dark" role="status">Chuyến này bạn đã có xe ngoài app. Không ai hỏi thêm nữa.</p>}

      {(t.status === "booked" || t.status === "done") && driver && (mine || isDriver) && (
        <section className="flex flex-col gap-3" data-testid="trip-driver">
          {mine ? (
            <>
              <h2 className="text-xl font-bold"><Ico e="🚚" /> Xe đã hẹn</h2>
              <HaulerCard h={driver} distance={dist(driver)} price={money(t.agreed_price)}>
                <div className="flex gap-2">
                  <ContactButtons toId={driver.id} phone={driver.phone} />
                </div>
              </HaulerCard>
            </>
          ) : (
            <>
              <p className="rounded-2xl bg-green-50 p-4 text-lg font-semibold text-green-900"><Ico e="🎉" /> Chủ hàng hẹn xe bạn chở{t.agreed_price ? `, ${money(t.agreed_price)}` : ""}.</p>
              {owner && <ContactButtons toId={owner.id} phone={owner.phone} />}
              <Link href={`/lich-cho/xong?chuyen=${t.id}`} className="btn-soft"><CircleCheck aria-hidden className="h-6 w-6" /> {t.status === "booked" ? "Giao xong, ghi tiền" : "Tiền xăng, tiền chở chuyến này"}</Link>
            </>
          )}
          {mine && t.status === "booked" && (
            <form action={finishTrip}>
              <input type="hidden" name="trip" value={t.id} />
              <button className="btn-primary w-full"><Ico e="✅" /> Đã chở xong</button>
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
            {myBid?.status === "pending" && myBid.claimed_at && (
              <p className="rounded-2xl bg-amber-50 p-4 text-amber-950" data-testid="claim-wait">Đã ghi <b>{formatVND(Number(myBid.price ?? 0))}</b>, {formatDateFull(myBid.trip_date ?? t.trip_date).toLowerCase()}. Chờ {owner?.full_name ?? "chủ hàng"} bấm “Đúng rồi”.</p>
            )}
            {busy.length > 0 && (
              <div className="rounded-2xl bg-amber-50 p-3 text-amber-950" data-testid="clash">
                <b>Ngày này bạn đã hẹn:</b>
                <BusyList items={busy} />
                <p>Gọi thì hỏi rõ mấy giờ tới lấy, chở chừng bao lâu.</p>
              </div>
            )}
            {owner && <TripContact trip={t.id} toId={owner.id} phone={owner.phone} name={owner.full_name} detail={`${tripTitle(t)}, ${formatDateFull(t.trip_date).toLowerCase()}`} again={myBid?.status === "pending"} />}
            {myBid?.status === "pending" && <Link href={`/xe-cho/${t.id}/ghi`} className="btn-soft"><Pencil aria-hidden className="h-6 w-6" /> {myBid.claimed_at ? "Sửa giá, ngày chở" : "Nhận rồi, ghi giá"}</Link>}
            {myBid?.status === "pending" && (
              <form action={withdrawBid} className="text-center">
                <input type="hidden" name="trip" value={t.id} />
                <button className="text-stone-500 underline">Thôi, tôi không chở</button>
              </form>
            )}
          </>
        ) : (
          <div className="flex flex-col gap-2 rounded-3xl bg-amber-50 p-4 text-lg" data-testid="need-hauler">
            <p>Bạn có xe và muốn nhận chở chuyến này? Bật “Tôi nhận chở hàng thuê” trước nhé.</p>
            <Link href="/xe-cho/xe-cua-toi" className="btn-primary"><Ico e="🚚" /> Xe của tôi</Link>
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
      <Link href="/xe-cho" className="back"><Ico e="←" /> Quay lại</Link>
      <Suspense fallback={<Loading />}>
        <TripDetail params={params} searchParams={searchParams as Promise<{ moi?: string }>} />
      </Suspense>
      <AppNav />
    </div>
  );
}
