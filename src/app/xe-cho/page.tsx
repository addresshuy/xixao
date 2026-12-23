import { Ico, Txt } from "@/components/ico";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AppNav } from "@/components/app-nav";
import { Loading } from "@/components/loading";
import { formatDateVN, nextStepFor, todayVN } from "@/lib/constants";
import { findCrop } from "@/lib/crops";
import { formatDistance, rankByProximity } from "@/lib/geo";
import { formatLoad, TRIP_COLUMNS, TRIP_STATUS, vehicleLine, type HaulTrip } from "@/lib/haul";
import { formatMoneyShort } from "@/lib/money";
import { getCurrentProfile } from "@/lib/supabase/server";

type Soon = { commune: string; crop: string; custom: boolean; plots: number; kg: number | null; first_day: string };

function TripRow({ t, distance, extra }: { t: HaulTrip; distance?: string | null; extra?: string | null }) {
  const st = TRIP_STATUS[t.status] ?? TRIP_STATUS.open;
  return (
    <li>
      <Link href={`/xe-cho/${t.id}`} className="card flex flex-col gap-1" data-testid="trip-row">
        <span className="flex items-start justify-between gap-2">
          <span className="text-lg font-extrabold">{t.goods}{t.quantity_kg != null ? `, ${formatLoad(t.quantity_kg)}` : ""}</span>
          <span className={`shrink-0 rounded-full px-2 py-0.5 text-sm font-semibold ${st.cls}`}>{st.label}</span>
        </span>
        <span className="text-stone-800">{t.from_place} → {t.to_place}</span>
        <span className="text-stone-600">
          <Ico e="📅" /> {formatDateVN(t.trip_date)}{t.trip_time ? `, ${t.trip_time}` : ""}
          {distance ? `, cách ${distance}` : ""}
          {t.price_offer != null ? `, trả ${formatMoneyShort(Number(t.price_offer))}` : ""}
        </span>
        {extra && <span className="font-semibold text-amber-800"><Txt t={extra} /></span>}
      </Link>
    </li>
  );
}

/** Xe chở hàng: chuyến tôi đăng; nếu tôi có xe thì thêm chuyến quanh đây, chuyến tôi nhận, sắp thu hoạch tuần tới. */
async function Haul() {
  const { supabase, userId, profile } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  const next = nextStepFor(profile);
  if (next !== "/trang-chu") redirect(next);
  const p = profile!;
  const today = todayVN();
  const [{ data: mineRows }, { data: bidRows }] = await Promise.all([
    supabase.from("haul_trips").select(TRIP_COLUMNS).eq("owner_id", userId).neq("status", "hidden").order("created_at", { ascending: false }).limit(10),
    supabase.from("haul_bids").select("trip_id, status").eq("driver_id", userId).order("created_at", { ascending: false }).limit(30),
  ]);
  const mine = (mineRows ?? []) as HaulTrip[];
  const { data: myBidCounts } = mine.length
    ? await supabase.from("haul_bids").select("trip_id").in("trip_id", mine.map((t) => t.id)).eq("status", "pending")
    : { data: [] };
  const bidsOn = (id: string) => (myBidCounts ?? []).filter((b) => b.trip_id === id).length;

  let near: { t: HaulTrip; d: string | null }[] = [];
  let taken: HaulTrip[] = [];
  let soon: Soon[] = [];
  if (p.haul_on) {
    const { data: open } = await supabase
      .from("haul_trips")
      .select(TRIP_COLUMNS)
      .eq("status", "open")
      .neq("owner_id", userId)
      .gte("trip_date", today)
      .order("trip_date")
      .limit(300);
    near = rankByProximity(p, (open ?? []) as HaulTrip[])
      .filter((r) => (r.km != null ? r.km <= p.haul_radius_km : r.tier <= 2))
      .slice(0, 30)
      .map((r) => ({ t: r.item, d: formatDistance(r.km, r.sameCommune) }));
    const bidIds = (bidRows ?? []).map((b) => b.trip_id);
    if (bidIds.length) {
      const { data } = await supabase.from("haul_trips").select(TRIP_COLUMNS).in("id", bidIds).in("status", ["open", "booked", "done"]).order("trip_date", { ascending: false });
      taken = (data ?? []) as HaulTrip[];
    }
    if (p.lat != null && p.lng != null) {
      const { data } = await supabase.rpc("harvest_soon_near", { p_lat: p.lat, p_lng: p.lng, p_km: p.haul_radius_km, p_days: 10 });
      soon = (data ?? []) as Soon[];
    }
  }
  const bidStatus = (id: string) => (bidRows ?? []).find((b) => b.trip_id === id)?.status;
  const nearIds = new Set(near.map((n) => n.t.id));

  return (
    <div className="flex flex-col gap-5">
      <Link href="/xe-cho/dang" className="flex min-h-16 items-center justify-center gap-2 rounded-full bg-brand text-xl font-bold text-white">
        <Ico e="🚚" /> Tìm xe chở hàng
      </Link>

      {p.haul_on ? (
        <>
          <Link href="/xe-cho/xe-cua-toi" className="flex items-center justify-between rounded-2xl bg-mint p-3" data-testid="my-truck">
            <span className="font-semibold"><Txt t={vehicleLine(p)} />, chạy trong {p.haul_radius_km} cây số</span>
            <span className="text-brand underline">Sửa</span>
          </Link>
          <section className="flex flex-col gap-2" data-testid="trips-near">
            <h2 className="text-xl font-bold">Chuyến quanh đây ({near.length})</h2>
            {near.length === 0 && <p className="rounded-2xl bg-stone-50 p-4 text-stone-700">Chưa có chuyến nào cần xe quanh bạn. Có chuyến mới, app báo ngay.</p>}
            <ul className="flex flex-col gap-2">
              {near.map(({ t, d }) => (
                <TripRow key={t.id} t={t} distance={d} extra={bidStatus(t.id) === "pending" ? "🙋 Bạn đã nhận lời, chờ chủ hàng chọn" : null} />
              ))}
            </ul>
          </section>
          {soon.length > 0 && (
            <section className="flex flex-col gap-2 rounded-3xl bg-amber-50 p-4" data-testid="harvest-soon">
              <h2 className="text-lg font-extrabold text-amber-900"><Ico e="🧺" /> Sắp thu hoạch 10 ngày tới</h2>
              <p className="text-stone-700">Từ các thửa bà con cho xem ngày thu. Biết trước để xếp lịch xe.</p>
              <ul className="flex flex-col gap-1 text-lg">
                {soon.map((s) => {
                  const c = s.custom ? null : findCrop(s.crop);
                  return (
                    <li key={s.commune + s.crop} className="flex justify-between gap-2">
                      <span>{c ? `${c.icon} ${c.label}` : <><Ico e="🧺" /> {s.crop}</>}, {s.commune}</span>
                      <b className="shrink-0">{s.kg ? `~${formatLoad(s.kg)}, ` : ""}{s.plots} thửa, từ {formatDateVN(s.first_day)}</b>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
          {taken.filter((t) => !nearIds.has(t.id) || t.status !== "open").length > 0 && (
            <section className="flex flex-col gap-2" data-testid="trips-taken">
              <h2 className="text-xl font-bold">Chuyến tôi nhận chở</h2>
              <ul className="flex flex-col gap-2">
                {taken
                  .filter((t) => !nearIds.has(t.id) || t.status !== "open")
                  .map((t) => (
                    <TripRow
                      key={t.id}
                      t={t}
                      extra={t.driver_id === userId ? (t.status === "done" ? "✅ Bạn đã chở xong" : "🎉 Chủ hàng đã chọn xe bạn") : t.status === "open" ? "Chờ chủ hàng chọn" : "Đã có xe khác"}
                    />
                  ))}
              </ul>
            </section>
          )}
        </>
      ) : (
        <Link href="/xe-cho/xe-cua-toi" className="flex flex-col gap-1 rounded-3xl border-2 border-dashed border-brand p-4" data-testid="become-hauler">
          <span className="text-lg font-bold"><Ico e="🚚" /> Bạn có xe? Nhận chở hàng thuê</span>
          <span className="text-stone-700">Có chuyến hàng quanh bạn, app báo ngay. Giá bạn và chủ hàng tự thỏa.</span>
        </Link>
      )}

      <section className="flex flex-col gap-2" data-testid="trips-mine">
        <h2 className="text-xl font-bold">Chuyến tôi đăng</h2>
        {mine.length === 0 && <p className="rounded-2xl bg-stone-50 p-4 text-stone-700">Bạn chưa đăng chuyến nào. Bán hàng xong cần chở thì bấm “Tìm xe chở hàng”.</p>}
        <ul className="flex flex-col gap-2">
          {mine.map((t) => (
            <TripRow key={t.id} t={t} extra={t.status === "open" && bidsOn(t.id) > 0 ? `🙋 ${bidsOn(t.id)} xe muốn chở, chạm để chọn` : null} />
          ))}
        </ul>
      </section>
      <p className="text-sm text-stone-600">App chỉ nối người bán với người có xe. Hai bên tự thỏa giá và tự trả tiền với nhau.</p>
    </div>
  );
}

export default function HaulPage() {
  return (
    <div className="flex flex-col gap-4 pt-4">
      <h1 className="text-3xl font-bold text-brand"><Ico e="🚚" /> Xe chở hàng</h1>
      <Suspense fallback={<Loading />}>
        <Haul />
      </Suspense>
      <AppNav />
    </div>
  );
}
