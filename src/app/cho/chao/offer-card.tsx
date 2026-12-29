import Link from "next/link";
import { ExpertBadge } from "@/components/expert-badge";
import { Ico } from "@/components/ico";
import { formatDateVN } from "@/lib/constants";
import { formatPricePerKg, formatQty, OFFER_STATUS_LABEL, photoUrl, type Offer } from "@/lib/market";
import { formatVND } from "@/lib/money";
import { formatRating } from "@/lib/specialties";

export type OfferSeller = { id: string; full_name: string | null; commune: string | null; rating_avg: number | null; rating_count: number | null; expert: boolean };

export const offerState = (o: Pick<Offer, "status" | "check_state" | "check_on">) =>
  o.status === "pending" ? (o.check_state === "hen" && o.check_on ? `Coi hàng ${formatDateVN(o.check_on).toLowerCase()}` : "Chờ coi hàng") : o.status === "declined" ? "Không nhận" : (OFFER_STATUS_LABEL[o.status] ?? o.status);

/** Giá chào so với giá đang ghi trên bảng. */
export function versus(price: number, l: { price_min: number | null; price_max: number | null }) {
  const lo = l.price_min ?? l.price_max;
  const hi = l.price_max ?? l.price_min;
  if (lo == null || hi == null) return null;
  return price > hi ? `cao hơn giá bạn ghi ${formatVND(price - hi)}` : price < lo ? `thấp hơn giá bạn ghi ${formatVND(lo - price)}` : "đúng giá bạn ghi";
}

/** Một lời chào hàng trong danh sách: của ai, bao nhiêu ký, giá, đang ở bước nào. */
export function OfferCard({ o, title, seller, listed }: { o: Offer; title: string; seller: OfferSeller | null; listed: { price_min: number | null; price_max: number | null } | null }) {
  const open = o.status === "pending";
  const v = seller && listed && open ? versus(o.price_per_kg, listed) : null;
  return (
    <Link href={open || o.status === "declined" || o.status === "withdrawn" ? `/cho/chao/${o.id}` : `/cho/don/${o.id}`} className="card flex flex-col gap-2" data-testid="offer-card">
      <span className="flex items-start gap-3">
        {o.photos[0] && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photoUrl(o.photos[0])} alt="" loading="lazy" className="h-16 w-16 shrink-0 rounded-2xl object-cover" />
        )}
        <span className="min-w-0 flex-1">
          <b className="block text-lg leading-tight">{title}, {formatQty(o.quantity_kg)}</b>
          {seller && <span className="text-stone-700">{[seller.full_name ?? "Chủ ruộng", seller.commune, formatRating(seller.rating_avg, seller.rating_count)].filter(Boolean).join(", ")} {seller.expert && <ExpertBadge />}</span>}
        </span>
        <span className={`shrink-0 rounded-full px-3 py-1 text-sm font-semibold ${open ? "bg-amber-100 text-amber-900" : o.status === "accepted" || o.status === "done" ? "bg-green-100 text-green-900" : "bg-stone-100 text-stone-700"}`}>{offerState(o)}</span>
      </span>
      <span className="text-2xl font-extrabold text-brand">{formatPricePerKg(o.price_per_kg)}</span>
      {v && <span className="-mt-2 text-stone-700">{v[0].toUpperCase() + v.slice(1)}</span>}
      <span className="flex flex-wrap gap-x-4 text-stone-800"><span><Ico e="📅" /> Có hàng {formatDateVN(o.pickup_date).toLowerCase()}</span>{seller && o.plot_id && <span><Ico e="🌱" /> Có lịch sử trồng</span>}</span>
    </Link>
  );
}
