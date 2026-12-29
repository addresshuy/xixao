import { ChevronRight, Truck } from "lucide-react";
import Link from "next/link";
import { whenText } from "@/app/giao-hang/parts";
import { PhoneButtons } from "@/components/phone-buttons";
import type { Deal } from "@/lib/deal";
import { dealTruck, deliveryDriver, deliveryState, type Delivery } from "@/lib/deliveries";

/** Khâu chở hàng của đơn: ai tới lấy, ngày nào; chưa có ai thì nút kế tiếp cho bên phải lo xe. */
export function WhoHauls({ d, buying, name, delivery }: { d: Deal; buying: boolean; name: string; delivery: Delivery | null }) {
  const by = dealTruck(d);
  if (delivery) {
    const who = deliveryDriver(delivery);
    const text = `${whenText(delivery.ship_date, delivery.ship_time)}. ${deliveryState(delivery).label}`;
    if (buying)
      return (
        <Link href={`/giao-hang/${delivery.id}`} className="card flex items-center gap-3" data-testid="deal-delivery">
          <Truck aria-hidden className="h-8 w-8 shrink-0 text-brand" />
          <span className="min-w-0 flex-1"><b className="block text-lg leading-tight">{who ? `${who.name} đi lấy hàng` : "Đang tìm xe đi lấy hàng"}</b><span className="text-stone-700">{text}</span></span>
          <ChevronRight aria-hidden className="h-6 w-6 shrink-0 text-stone-500" />
        </Link>
      );
    return (
      <section className="card flex flex-col gap-3" data-testid="deal-delivery">
        <p className="flex items-center gap-3"><Truck aria-hidden className="h-8 w-8 shrink-0 text-brand" /><span><b className="block text-lg leading-tight">{who ? `${who.name} tới lấy hàng` : `${name} đang tìm xe tới lấy`}</b>{d.picked_at ? "Đã lấy hàng" : text}</span></p>
        {who?.phone && !d.picked_at && <PhoneButtons phone={who.phone.replace(/^0/, "84")} who={who.name} />}
      </section>
    );
  }
  if (by === "buyer")
    return buying ? (
      !d.weigh_state && <Link href={`/giao-hang/xep?don=${d.id}`} className="btn-soft" data-testid="plan-driver"><Truck aria-hidden className="h-6 w-6" /> Xếp người đi lấy hàng</Link>
    ) : (
      <p className="rounded-2xl bg-mint p-3 text-brand-dark" data-testid="no-truck-needed">{name} có xe tới ruộng lấy. Bạn khỏi tìm xe.</p>
    );
  if (buying) return <p className="rounded-2xl bg-mint p-3 text-brand-dark">{name} chở hàng tới cho bạn.</p>;
  const place = [d.buyer?.receive_place, d.buyer?.receive_hours].filter(Boolean).join(", ");
  return (
    <>
      {place && <p className="rounded-2xl bg-mint p-3 text-brand-dark">Chở tới: <b>{place}</b></p>}
      <Link href={`/xe-cho/dang${d.listing_id ? `?tin=${d.listing_id}` : ""}`} className="btn-soft" data-testid="find-truck"><Truck aria-hidden className="h-6 w-6" /> Bạn lo xe: tìm xe chở hàng</Link>
    </>
  );
}
