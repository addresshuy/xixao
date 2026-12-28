import { ChevronRight, Truck } from "lucide-react";
import Link from "next/link";
import { CropThumb } from "@/components/crop-thumb";
import { formatDateVN } from "@/lib/constants";
import { dealItem, dealKg, dealOther, dealTitle, type Deal } from "@/lib/deal";
import { deliveryDriver, deliveryState, type Delivery } from "@/lib/deliveries";
import { cropIcon, formatQty } from "@/lib/market";

/** "Ngày mai, sáng sớm" */
export const whenText = (date: string, time?: string | null) => [formatDateVN(date), time?.toLowerCase()].filter(Boolean).join(", ");
/** "Khoai lang của Chú Tư, Bưởi của Cô Năm" */
export const goodsText = (deals: Deal[], me: string) => deals.map((d) => `${dealTitle(d)} của ${dealOther(d, me).name}`).join(", ");

export function DeliveryCard({ d, deals, me }: { d: Delivery; deals: Deal[]; me: string }) {
  const st = deliveryState(d);
  const who = deliveryDriver(d);
  return (
    <Link href={`/giao-hang/${d.id}`} className="card flex items-center gap-3" data-testid="delivery-card">
      <Truck aria-hidden className="h-8 w-8 shrink-0 text-brand" />
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-2"><b className="text-lg leading-tight">{whenText(d.ship_date, d.ship_time)}</b><span className={`rounded-full px-2.5 py-0.5 text-sm font-semibold ${st.cls}`}>{st.label}</span></span>
        <span className="block">{who ? `${who.name} chở` : "Chờ xe nhận"}, {formatQty(deals.reduce((s, x) => s + dealKg(x), 0))}</span>
        <span className="block text-stone-600">{goodsText(deals, me)}</span>
      </span>
      <ChevronRight aria-hidden className="h-6 w-6 shrink-0 text-stone-500" />
    </Link>
  );
}

/** Một đơn: hàng gì, của ai, bao nhiêu ký, ngày nào. */
export function DealLine({ d, me }: { d: Deal; me: string }) {
  const it = dealItem(d);
  const o = dealOther(d, me);
  return (
    <>
      <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-mint" aria-hidden><CropThumb k={it.crop === "khac" ? it.label : it.crop} icon={cropIcon(it.crop)} size="h-12 w-12" text="text-3xl" /></span>
      <span className="min-w-0 flex-1">
        <b className="block text-lg leading-tight">{dealTitle(d)}, {formatQty(dealKg(d))}</b>
        <span className="block text-stone-600">{[o.name, o.person?.commune, formatDateVN(d.pickup_date).toLowerCase()].filter(Boolean).join(", ")}</span>
      </span>
    </>
  );
}
