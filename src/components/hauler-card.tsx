import Link from "next/link";
import type { ReactNode } from "react";
import { vehicleLine, type Hauler } from "@/lib/haul";
import { formatRating } from "@/lib/specialties";
import { initial } from "@/lib/xom";

/** Thẻ người có xe: tên, xe, sao, số chuyến, giấy phép tự khai, khoảng cách. */
export function HaulerCard({ h, distance, price, note, children }: { h: Hauler; distance?: string | null; price?: string | null; note?: string | null; children?: ReactNode }) {
  const rating = formatRating(h.rating_avg, h.rating_count);
  return (
    <article className="card flex flex-col gap-2" data-testid="hauler-card">
      <div className="flex items-center gap-3">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brand text-xl font-extrabold text-white" aria-hidden>
          {initial(h.full_name ?? "X")}
        </span>
        <div className="min-w-0 flex-1">
          <Link href={`/nguoi/${h.id}`} className="block text-lg font-bold leading-tight underline decoration-stone-300 underline-offset-4">
            {h.full_name ?? "Người có xe"}
          </Link>
          <p className="text-stone-700">{vehicleLine(h)}</p>
        </div>
        {price && (
          <div className="shrink-0 text-right">
            <p className="text-xl font-extrabold text-brand">{price}</p>
            <p className="text-sm text-stone-600">đề nghị</p>
          </div>
        )}
      </div>
      <p className="flex flex-wrap gap-1.5 text-sm font-semibold">
        {h.haul_permit && <span className="rounded-full bg-mint px-2 py-0.5 text-brand-dark">Có phù hiệu (tự khai)</span>}
        {rating && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-amber-900">{rating}</span>}
        {h.haul_trip_count > 0 && <span className="rounded-full bg-stone-100 px-2 py-0.5 text-stone-700">{h.haul_trip_count} chuyến</span>}
        {distance && <span className="rounded-full bg-stone-100 px-2 py-0.5 text-stone-700">Cách {distance}</span>}
      </p>
      {note && <p className="rounded-2xl bg-stone-50 p-3">💬 {note}</p>}
      {children}
    </article>
  );
}
