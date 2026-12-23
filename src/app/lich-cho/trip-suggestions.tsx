import { Search } from "lucide-react";
import Link from "next/link";
import { TripCard } from "@/components/trip-card";
import { TripContact } from "@/components/trip-contact";
import { formatDateFull, todayVN } from "@/lib/constants";
import { formatDistance, rankByProximity } from "@/lib/geo";
import { TRIP_COLUMNS, tripTitle, type HaulTrip } from "@/lib/haul";
import { getCurrentProfile } from "@/lib/supabase/server";

/** Chuyến đang cần xe trong bán kính của mình: đúng ngày đang xem, hoặc (không có `day`) chuyến gần ngày nhất. */
export async function TripSuggestions({ day, taken }: { day?: string; taken?: Set<string> }) {
  const { supabase, userId, profile } = await getCurrentProfile();
  const p = profile!;
  type Open = HaulTrip & { owner: { full_name: string | null; phone: string | null } | null };
  const { data } = await supabase
    .from("haul_trips")
    .select(`${TRIP_COLUMNS}, owner:profiles!haul_trips_owner_id_fkey(full_name, phone)`)
    .eq("status", "open")
    .neq("owner_id", userId!)
    .gte("trip_date", todayVN())
    .order("trip_date")
    .limit(200);
  const near = rankByProximity(p, ((data ?? []) as unknown as Open[]).filter((t) => !taken?.has(t.id))).filter((r) => (r.km != null ? r.km <= p.haul_radius_km : r.tier <= 2));
  const same = near.filter((r) => r.item.trip_date === day).slice(0, 3);
  const shown = same.length ? same : near.sort((a, b) => a.item.trip_date.localeCompare(b.item.trip_date)).slice(0, 2);
  return (
    <section className="flex flex-col gap-3" aria-label="Đang cần xe" data-testid="trip-suggestions">
      {shown.length > 0 ? (
        <>
          <h2 className="text-xl font-bold">{!day ? "Chuyến đang cần xe" : same.length ? "Đang cần xe, gọi thử" : "Hôm đó chưa ai cần, xem ngày khác"}</h2>
          {shown.map(({ item: t, km, sameCommune }) => (
            <TripCard key={t.id} t={t} distance={formatDistance(km, sameCommune)} urgent>
              <TripContact trip={t.id} toId={t.owner_id} phone={t.owner?.phone ?? null} name={t.owner?.full_name ?? null} detail={`${tripTitle(t)}, ${formatDateFull(t.trip_date).toLowerCase()}`} />
            </TripCard>
          ))}
        </>
      ) : (
        <p>Quanh đây chưa có ai cần xe. Có chuyến mới app báo bạn ngay.</p>
      )}
      <Link href="/xe-cho" className="btn-soft"><Search aria-hidden className="h-6 w-6" /> Xem thêm chuyến cần xe</Link>
    </section>
  );
}
