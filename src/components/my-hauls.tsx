import { ChevronRight, Truck } from "lucide-react";
import Link from "next/link";
import { loadMyHauls } from "@/app/giao-hang/load";
import { formatDateVN } from "@/lib/constants";
import { deliveryState, loadStops, stopsKg } from "@/lib/deliveries";
import { formatQty } from "@/lib/market";
import { getCurrentProfile } from "@/lib/supabase/server";

/** Hàng nơi mua giao cho mình đi lấy (người của siêu thị, bách hoá, xe quen). Không có thì không hiện gì. */
export async function MyHauls({ title = "Hàng bạn được giao chở", empty = null }: { title?: string | null; empty?: string | null }) {
  const { supabase, userId } = await getCurrentProfile();
  if (!userId) return null;
  const list = await loadMyHauls(supabase, userId);
  if (!list.length) return empty ? <p className="rounded-2xl bg-stone-50 p-4 text-lg text-stone-700">{empty}</p> : null;
  const stops = await loadStops(supabase, list.map((d) => d.id));
  return (
    <section className="flex flex-col gap-3" data-testid="my-hauls">
      {title && <h2 className="text-xl font-bold">{title}</h2>}
      {list.map((d) => {
        const s = stops.get(d.id) ?? [];
        const st = deliveryState(d);
        return (
          <Link key={d.id} href={`/giao-hang/${d.id}`} className="card flex items-center gap-3 border-amber-300! bg-amber-50!">
            <Truck aria-hidden className="h-8 w-8 shrink-0 text-brand" />
            <span className="min-w-0 flex-1">
              <b className="block text-lg leading-tight">{formatDateVN(d.ship_date)}{d.ship_time ? `, ${d.ship_time.toLowerCase()}` : ""}</b>
              <span className="block">{s.length} chỗ lấy, {formatQty(stopsKg(s))}. {st.label}</span>
              <span className="block text-stone-600">Cho {d.buyer?.full_name ?? "thương lái"}{d.to_place ? `, về ${d.to_place}` : ""}</span>
            </span>
            <ChevronRight aria-hidden className="h-6 w-6 shrink-0 text-stone-500" />
          </Link>
        );
      })}
    </section>
  );
}
