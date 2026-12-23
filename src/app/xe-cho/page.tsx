import { CalendarDays, Plus, Truck } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AppNav } from "@/components/app-nav";
import { Ico, Txt } from "@/components/ico";
import { Loading } from "@/components/loading";
import { TripCard } from "@/components/trip-card";
import { TripContact } from "@/components/trip-contact";
import { formatDateFull, formatDateVN, nextStepFor, todayVN } from "@/lib/constants";
import { findCrop } from "@/lib/crops";
import { formatDistance, rankByProximity } from "@/lib/geo";
import { formatLoad, TRIP_COLUMNS, TRIP_STATUS, tripTitle, vehicleLine, type HaulTrip } from "@/lib/haul";
import { getCurrentProfile } from "@/lib/supabase/server";
import { DayFilter } from "./day-filter";

type Soon = { commune: string; crop: string; custom: boolean; plots: number; kg: number | null; first_day: string };
type OpenTrip = HaulTrip & { owner: { full_name: string | null; phone: string | null } | null };

/** Người có xe: các chuyến cần xe quanh đây, gọi là xong. Người khác: chuyến mình đăng, ai đã gọi. */
async function Haul({ searchParams }: { searchParams: Promise<{ ngay?: string }> }) {
  const { supabase, userId, profile } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  const next = nextStepFor(profile);
  if (next !== "/trang-chu") redirect(next);
  const p = profile!;
  const today = todayVN();
  const { ngay } = await searchParams;
  const { data: mineRows } = await supabase.from("haul_trips").select(TRIP_COLUMNS).eq("owner_id", userId).neq("status", "hidden").order("created_at", { ascending: false }).limit(10);
  const mine = (mineRows ?? []) as HaulTrip[];
  const { data: bids } = mine.length ? await supabase.from("haul_bids").select("trip_id, claimed_at").in("trip_id", mine.map((t) => t.id)).eq("status", "pending") : { data: [] };
  const extra = (t: HaulTrip) => {
    const b = (bids ?? []).filter((x) => x.trip_id === t.id);
    if (t.status !== "open" || !b.length) return null;
    return b.some((x) => x.claimed_at) ? "Có xe ghi là đã nhận chở, chạm để xác nhận" : `${b.length} xe đã gọi bạn`;
  };

  let near: { t: OpenTrip; d: string | null }[] = [];
  let soon: Soon[] = [];
  const called = new Map<string, string>();
  if (p.haul_on) {
    const [{ data: open }, { data: my }, harvest] = await Promise.all([
      supabase.from("haul_trips").select(`${TRIP_COLUMNS}, owner:profiles!haul_trips_owner_id_fkey(full_name, phone)`).eq("status", "open").neq("owner_id", userId).gte("trip_date", today).order("trip_date").limit(300),
      supabase.from("haul_bids").select("trip_id, claimed_at").eq("driver_id", userId).eq("status", "pending").limit(100),
      p.lat != null && p.lng != null ? supabase.rpc("harvest_soon_near", { p_lat: p.lat, p_lng: p.lng, p_km: p.haul_radius_km, p_days: 10 }) : Promise.resolve({ data: [] }),
    ]);
    near = rankByProximity(p, (open ?? []) as unknown as OpenTrip[])
      .filter((r) => (r.km != null ? r.km <= p.haul_radius_km : r.tier <= 2))
      .map((r) => ({ t: r.item, d: formatDistance(r.km, r.sameCommune) }))
      .sort((a, b) => a.t.trip_date.localeCompare(b.t.trip_date));
    for (const b of my ?? []) called.set(b.trip_id, b.claimed_at ? "Đã ghi giá, chờ chủ hàng xác nhận" : "Đã gọi, chưa chốt");
    soon = (harvest.data ?? []) as Soon[];
  }
  const dates = [...new Set(near.map((n) => n.t.trip_date))];
  const day = ngay && dates.includes(ngay) ? ngay : "";
  const shown = near.filter((n) => !day || n.t.trip_date === day).slice(0, 30);

  const myTrips = (
    <section className="flex flex-col gap-2" data-testid="trips-mine">
      <h2 className="text-xl font-bold">Chuyến tôi cần xe</h2>
      {mine.length === 0 && <p className="rounded-2xl bg-stone-50 p-4 text-stone-700">Bạn chưa đăng chuyến nào. Bán hàng xong cần chở thì bấm “Tìm xe chở hàng”.</p>}
      <ul className="flex flex-col gap-2">
        {mine.map((t) => {
          const st = TRIP_STATUS[t.status] ?? TRIP_STATUS.open;
          return (
            <li key={t.id}>
              <Link href={`/xe-cho/${t.id}`} className="card flex flex-col gap-1" data-testid="trip-row">
                <span className="flex items-start justify-between gap-2"><b className="text-lg leading-tight">{tripTitle(t)}</b><span className={`tag shrink-0 ${st.cls}`}>{st.label}</span></span>
                <span>{t.from_place} tới {t.to_place}</span>
                <span className="text-stone-600">{formatDateVN(t.trip_date)}{t.trip_time ? `, ${t.trip_time.toLowerCase()}` : ""}</span>
                {extra(t) && <span className="font-semibold text-amber-900">{extra(t)}</span>}
              </Link>
            </li>
          );
        })}
      </ul>
      <Link href="/xe-cho/dang" className={p.haul_on ? "btn-line" : "btn-primary"}><Plus aria-hidden className="h-6 w-6" /> Tìm xe chở hàng</Link>
    </section>
  );

  if (!p.haul_on)
    return (
      <div className="flex flex-col gap-5">
        <h1 className="text-3xl font-extrabold text-brand">Xe chở hàng</h1>
        {myTrips}
        <Link href="/xe-cho/xe-cua-toi" className="flex flex-col gap-1 rounded-3xl border-2 border-dashed border-brand p-4" data-testid="become-hauler">
          <span className="text-lg font-bold"><Ico e="🚚" /> Bạn có xe? Nhận chở hàng thuê</span>
          <span className="text-stone-700">Có chuyến hàng quanh bạn, app báo ngay. Giá hai bên tự thoả.</span>
        </Link>
      </div>
    );

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-3xl font-extrabold text-brand">Chuyến cần xe</h1>
      {!p.haul_vehicle && <Link href="/xe-cho/xe-cua-toi" className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-lg font-bold">Bạn chạy xe gì? Ghi để chủ hàng biết mà gọi.</Link>}
      <DayFilter value={day} options={[{ value: "", label: `Tất cả ngày (${near.length})` }, ...dates.map((d) => ({ value: d, label: formatDateFull(d) }))]} />
      <section className="flex flex-col gap-3" data-testid="trips-near">
        {shown.length === 0 && <p className="rounded-2xl bg-stone-50 p-4 text-lg text-stone-700">Chưa có chuyến nào cần xe quanh bạn. Có chuyến mới, app báo ngay.</p>}
        {shown.map(({ t, d }) => (
          <TripCard key={t.id} t={t} distance={d} tag={called.get(t.id)}>
            <TripContact trip={t.id} toId={t.owner_id} phone={t.owner?.phone ?? null} name={t.owner?.full_name ?? null} detail={`${tripTitle(t)}, ${formatDateFull(t.trip_date).toLowerCase()}`} again={called.has(t.id)} />
          </TripCard>
        ))}
      </section>
      <Link href="/lich-cho" className="btn-soft"><CalendarDays aria-hidden className="h-6 w-6" /> Lịch chở của tôi</Link>
      {soon.length > 0 && (
        <section className="flex flex-col gap-2 rounded-3xl bg-amber-50 p-4" data-testid="harvest-soon">
          <h2 className="text-lg font-extrabold text-amber-900">Sắp thu hoạch 10 ngày tới</h2>
          <p className="text-stone-700">Từ các thửa bà con cho xem ngày thu. Biết trước để xếp lịch xe.</p>
          <ul className="flex flex-col gap-1 text-lg">
            {soon.map((s) => {
              const c = s.custom ? null : findCrop(s.crop);
              return (
                <li key={s.commune + s.crop} className="flex justify-between gap-2">
                  <span><Ico e={c?.icon ?? "🧺"} /> {c?.label ?? s.crop}, {s.commune}</span>
                  <b className="shrink-0">{s.kg ? `${formatLoad(s.kg)}, ` : ""}{s.plots} thửa, từ {formatDateVN(s.first_day)}</b>
                </li>
              );
            })}
          </ul>
        </section>
      )}
      <Link href="/xe-cho/xe-cua-toi" className="flex items-center gap-3 rounded-2xl border border-stone-200 p-3" data-testid="my-truck">
        <Truck aria-hidden className="h-7 w-7 shrink-0 text-brand" />
        <span className="flex-1 font-semibold"><Txt t={vehicleLine(p)} />, chạy trong {p.haul_radius_km} cây số</span>
        <span className="text-brand underline">Sửa</span>
      </Link>
      {(mine.length > 0 || p.role !== "hauler") && myTrips}
      <p className="text-stone-600">App chỉ nối chủ hàng với người có xe. Hai bên tự thoả giá và tự trả tiền với nhau.</p>
    </div>
  );
}

export default function HaulPage({ searchParams }: PageProps<"/xe-cho">) {
  return (
    <>
      <Suspense fallback={<Loading />}>
        <Haul searchParams={searchParams as Promise<{ ngay?: string }>} />
      </Suspense>
      <AppNav />
    </>
  );
}
