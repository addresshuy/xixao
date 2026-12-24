import { Ico } from "@/components/ico";
import { ContactButtons } from "@/components/contact-buttons";
import { formatDateVN } from "@/lib/constants";
import { formatPricePerKg, formatQty, OFFER_STATUS_LABEL, type Offer } from "@/lib/market";
import { formatMoneyShort } from "@/lib/money";
import { formatRating } from "@/lib/specialties";
import { offerAction, rateOffer } from "./actions";

export type OfferPerson = { id: string; full_name: string | null; phone: string | null; rating_avg: number | null; rating_count: number | null; expert?: boolean };

const STATUS_CLS: Record<string, string> = {
  pending: "bg-amber-100 text-amber-900",
  accepted: "bg-green-100 text-green-900",
  done: "bg-mint text-brand-dark",
};

function Act({ id, act, label, cls }: { id: string; act: string; label: string; cls: string }) {
  return (
    <form action={offerAction} className="flex flex-1">
      <input type="hidden" name="offer_id" value={id} />
      <input type="hidden" name="act" value={act} />
      <button className={cls}>{label}</button>
    </form>
  );
}

/**
 * Một đề nghị, nhìn từ phía người xem: ai gửi, giá, số lượng, ngày, thoả thuận chất lượng,
 * và nút theo trạng thái (đồng ý / từ chối / rút / gọi / đã giao xong / chấm sao).
 */
export function OfferRow({
  o,
  viewerId,
  other,
  title,
  myStars,
}: {
  o: Offer;
  viewerId: string;
  /** Người bên kia. */
  other: OfferPerson | null;
  /** Tên hàng (ở trang Đơn của tôi). */
  title?: string | null;
  myStars?: number | null;
}) {
  const incoming = o.to_id === viewerId;
  const otherName = other?.full_name ?? (o.buyer_id === viewerId ? "Chủ ruộng" : "Thương lái");
  const total = o.price_per_kg * Number(o.quantity_kg);

  return (
    <article className="card flex flex-col gap-2">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          {title && <p className="font-bold">{title}</p>}
          <p className="text-stone-700">
            {incoming ? "Từ " : "Gửi "}
            <b>{otherName}</b> {formatRating(other?.rating_avg, other?.rating_count)}
          </p>
        </div>
        <span className={`shrink-0 rounded-full px-3 py-1 text-sm font-semibold ${STATUS_CLS[o.status] ?? "bg-stone-100 text-stone-700"}`}>
          {OFFER_STATUS_LABEL[o.status] ?? o.status}
        </span>
      </div>
      <p className="text-2xl font-extrabold text-brand">{formatPricePerKg(o.price_per_kg)}</p>
      <p className="flex flex-wrap gap-x-4 gap-y-1 text-stone-800">
        <span><Ico e="⚖" /> {formatQty(o.quantity_kg)}</span>
        <span><Ico e="💵" /> Khoảng {formatMoneyShort(total)}</span>
        <span><Ico e="📅" /> {formatDateVN(o.pickup_date)}</span>
      </p>
      {o.terms && <p className="rounded-2xl bg-stone-50 p-3 whitespace-pre-line"><Ico e="📝" /> {o.terms}</p>}

      <div className="flex flex-wrap gap-2">
        {o.status === "pending" && incoming && (
          <>
            <Act id={o.id} act="accept" label="Đồng ý" cls="btn-primary" />
            <Act id={o.id} act="decline" label="Không đồng ý" cls="btn-soft w-full" />
          </>
        )}
        {o.status === "pending" && !incoming && <Act id={o.id} act="cancel" label="Thôi, không mua" cls="w-full py-2 text-stone-600 underline" />}
        {(o.status === "accepted" || (o.status === "pending" && incoming)) && other && (
          <div className="flex w-full gap-2">
            <ContactButtons toId={other.id} phone={other.phone} />
          </div>
        )}
        {o.status === "accepted" && (
          <>
            <Act id={o.id} act="done" label="Đã giao nhận xong" cls="btn-primary" />
            <Act id={o.id} act="cancel" label="Huỷ đơn" cls="w-full py-2 text-stone-600 underline" />
          </>
        )}
      </div>
      {o.status === "done" && other && (
        <form action={rateOffer} className="flex flex-col gap-2 rounded-2xl bg-amber-50 p-3">
          <input type="hidden" name="offer_id" value={o.id} />
          <input type="hidden" name="to_id" value={other.id} />
          <p className="font-semibold">{myStars ? `Bạn đã chấm ${otherName} ${myStars} sao. Chấm lại:` : `Chấm sao ${otherName}:`}</p>
          <div className="flex gap-1" role="group" aria-label="Số sao">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                name="stars"
                value={n}
                aria-label={`${n} sao`}
                className={`h-12 flex-1 rounded-xl text-2xl ${myStars && n <= myStars ? "bg-amber-300" : "bg-white"}`}
              >
                <Ico e="⭐" />
              </button>
            ))}
          </div>
        </form>
      )}
    </article>
  );
}
