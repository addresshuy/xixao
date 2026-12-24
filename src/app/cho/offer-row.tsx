import { Ico } from "@/components/ico";
import Link from "next/link";
import { ContactButtons } from "@/components/contact-buttons";
import { formatDateVN } from "@/lib/constants";
import { formatPricePerKg, formatQty, OFFER_STATUS_LABEL, type Offer } from "@/lib/market";
import { formatMoneyShort } from "@/lib/money";
import { formatRating } from "@/lib/specialties";
import { offerAction } from "./actions";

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
 * và nút theo trạng thái (đồng ý / từ chối / rút / gọi). Đã chốt thì mở đơn để cân, trả tiền.
 */
export function OfferRow({
  o,
  viewerId,
  other,
  title,
}: {
  o: Offer;
  viewerId: string;
  /** Người bên kia. */
  other: OfferPerson | null;
  /** Tên hàng (ở trang Đơn của tôi). */
  title?: string | null;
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
        {o.status === "pending" && incoming && other && <ContactButtons toId={other.id} phone={other.phone} />}
        {(o.status === "accepted" || o.status === "done") && (
          <Link href={`/cho/don/${o.id}`} className="btn-primary" data-testid="open-deal">
            Mở đơn
          </Link>
        )}
      </div>
    </article>
  );
}
