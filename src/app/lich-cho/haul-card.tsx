import { CircleCheck, MapPin, Phone, Truck } from "lucide-react";
import Link from "next/link";
import { TripPlaces } from "@/components/trip-card";
import { SlotLine } from "@/components/slot-editor";
import { TripContact } from "@/components/trip-contact";
import { formatDateFull, localPhone, todayVN } from "@/lib/constants";
import type { SlotItem } from "@/lib/gio";
import { ContactButtons } from "@/components/contact-buttons";
import { formatDistance, rankByProximity, type Place } from "@/lib/geo";
import { tripTitle } from "@/lib/haul";
import { doneHref, type TripEntry } from "@/lib/lich-cho";
import { formatVND } from "@/lib/money";
import { deleteOwnTrip } from "./actions";

const TAG = {
  booked: ["bg-brand text-white", "Đã chốt"],
  wait: ["bg-amber-100 text-amber-900", "Đã ghi giá, chờ chủ hàng xác nhận"],
  open: ["bg-amber-100 text-amber-900", "Đã gọi, chưa chốt"],
  done: ["bg-stone-100 text-stone-700", "Đã giao xong"],
} as const;

/** Một chuyến trong Lịch chở: chở gì, cho ai, lấy đâu, tới đâu, bao nhiêu tiền; gọi, chỉ đường, giao xong. */
export function HaulCard({ e, viewer, showDate = false, slot, busy = [] }: { e: TripEntry; viewer: Place; showDate?: boolean; slot?: SlotItem; busy?: SlotItem[] }) {
  const [r] = rankByProximity(viewer, [{ lat: e.lat, lng: e.lng, commune: null, district: null }]);
  const dist = formatDistance(r.km, false);
  const [cls, label] = TAG[e.state];
  const timed = slot && (e.state === "booked" || e.state === "wait");
  const map = e.lat != null && e.lng != null ? `${e.lat},${e.lng}` : e.from ? encodeURIComponent(e.from) : null;
  const t = { goods: e.goods, quantity_kg: e.kg };
  const detail = `${tripTitle(t)}, ${formatDateFull(e.date).toLowerCase()}`;
  return (
    <article className={`card flex flex-col gap-3 ${e.state === "booked" ? "border-green-200! bg-green-50/60!" : ""}`} data-testid="haul-entry" data-state={e.state}>
      <span className={`tag self-start ${cls}`}>{label}</span>
      <div className="flex items-center gap-3">
        <span className="flex h-15 w-15 shrink-0 items-center justify-center rounded-2xl bg-mint text-brand" aria-hidden><Truck className="h-8 w-8" /></span>
        <div className="min-w-0">
          <h3 className="text-lg leading-tight font-bold">{e.kind === "app" ? <Link href={`/xe-cho/${e.id}`}>{tripTitle(t)}</Link> : tripTitle(t)}</h3>
          {e.who && <p className="font-semibold text-brand-dark">Chở cho {e.who}</p>}
          {((e.time && !timed) || showDate) && <p className="text-stone-600">{[showDate ? formatDateFull(e.date) : null, timed ? null : e.time].filter(Boolean).join(", ")}</p>}
        </div>
      </div>
      {timed && <SlotLine item={slot} busy={busy} trip isToday={e.date === todayVN()} />}
      <TripPlaces from={e.from} to={e.to} distance={dist?.toLowerCase()} />
      <p className="text-2xl font-extrabold text-brand-dark">{e.amount ? <>{formatVND(e.amount)} <span className="text-base font-semibold text-stone-600">{e.state === "open" ? "chủ hàng muốn trả" : "cả chuyến"}</span></> : <span className="text-lg">{e.state === "open" ? "Giá hai bên nói chuyện" : "Chưa ghi giá"}</span>}</p>
      {e.state === "open" && e.toId ? (
        <>
          <TripContact trip={e.id} toId={e.toId} phone={e.phone} name={e.who} detail={detail} again />
          <Link href={`/xe-cho/${e.id}/ghi`} className="btn-soft">Nhận rồi, ghi giá</Link>
        </>
      ) : (
        e.phone && (e.toId ? <ContactButtons toId={e.toId} phone={e.phone} /> : <a href={`tel:+84${localPhone(e.phone).slice(1)}`} className="btn-primary"><Phone aria-hidden className="h-6 w-6" /> Gọi</a>)
      )}
      {e.state === "booked" && (
        <div className="flex gap-2">
          {map && <a href={`https://www.google.com/maps/dir/?api=1&destination=${map}`} target="_blank" rel="noopener noreferrer" className="btn-soft flex-1 px-2!"><MapPin aria-hidden className="h-6 w-6 shrink-0" /> Chỉ đường</a>}
          <Link href={doneHref(e)} className="btn-soft flex-1 px-2!"><CircleCheck aria-hidden className="h-6 w-6 shrink-0" /> Giao xong</Link>
        </div>
      )}
      {e.kind === "own" && e.state === "booked" && (
        <form action={deleteOwnTrip} className="text-center"><input type="hidden" name="id" value={e.id} /><button className="min-h-11 text-stone-600 underline">Bỏ chuyến này khỏi lịch</button></form>
      )}
    </article>
  );
}
