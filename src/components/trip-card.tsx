import { AlarmClock, House, MapPin, Truck } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { formatDateFull } from "@/lib/constants";
import { tripTitle } from "@/lib/haul";
import { lunarShort } from "@/lib/lunar";
import { formatVND } from "@/lib/money";

/** Lấy hàng ở đâu, chở tới đâu. */
export function TripPlaces({ from, to, distance }: { from: string | null; to: string | null; distance?: string | null }) {
  if (!from && !to) return null;
  return (
    <div className="flex flex-col gap-2">
      {from && <p className="flex items-center gap-3"><MapPin aria-hidden className="h-7 w-7 shrink-0 text-brand" /><span className="leading-tight"><span className="block text-stone-600">Lấy hàng</span><b className="text-lg">{from}{distance ? `, cách ${distance}` : ""}</b></span></p>}
      {to && <p className="flex items-center gap-3"><House aria-hidden className="h-7 w-7 shrink-0 text-brand" /><span className="leading-tight"><span className="block text-stone-600">Chở tới</span><b className="text-lg">{to}</b></span></p>}
    </div>
  );
}

/** Chuyến đang cần xe: hàng gì, ngày nào, lấy đâu chở đâu, chủ hàng muốn trả bao nhiêu. `urgent`: gợi ý cho ngày còn trống. */
export function TripCard({ t, distance, urgent = false, tag, children }: {
  t: { id: string; goods: string; quantity_kg: number | null; trip_date: string; trip_time: string | null; from_place: string; to_place: string; price_offer: number | null };
  distance?: string | null;
  urgent?: boolean;
  tag?: string | null;
  children?: ReactNode;
}) {
  return (
    <article className={`card flex flex-col gap-3 ${urgent ? "border-amber-300! bg-amber-50!" : ""}`} data-testid="trip-card">
      {urgent && <p className="flex items-center gap-2 font-bold text-amber-900"><span className="tag inline-flex items-center gap-1 bg-red-700 text-white"><AlarmClock aria-hidden className="h-5 w-5" /> CẦN GẤP</span> Chưa có ai chở</p>}
      {tag && <span className="tag self-start bg-amber-100 text-amber-900">{tag}</span>}
      <Link href={`/xe-cho/${t.id}`} className="flex items-center gap-3">
        <span className="flex h-15 w-15 shrink-0 items-center justify-center rounded-2xl bg-mint text-brand" aria-hidden><Truck className="h-8 w-8" /></span>
        <span className="min-w-0">
          <b className="block text-lg leading-tight">{tripTitle(t)}</b>
          <span className="font-semibold text-amber-900">{formatDateFull(t.trip_date)}{t.trip_time ? `, ${t.trip_time.toLowerCase()}` : ""} ({lunarShort(t.trip_date)})</span>
        </span>
      </Link>
      <TripPlaces from={t.from_place} to={t.to_place} distance={distance} />
      {t.price_offer != null ? (
        <p className="flex flex-wrap items-baseline gap-x-2 text-2xl font-extrabold text-brand-dark">{formatVND(Number(t.price_offer))} <span className="text-base font-semibold text-stone-600">chủ hàng muốn trả</span></p>
      ) : (
        <p className="text-lg font-bold text-brand-dark">Giá hai bên nói chuyện</p>
      )}
      {children}
    </article>
  );
}
