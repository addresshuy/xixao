import { Ico } from "@/components/ico";
import { CropThumb } from "@/components/crop-thumb";
import Link from "next/link";
import { postedByLine } from "@/lib/help";
import { formatDateVN } from "@/lib/constants";
import { seedLine } from "@/lib/seed";
import { buyKind, needQty } from "@/lib/retail";
import {
  cropIcon,
  formatPricePerKg,
  formatPriceRange,
  formatQty,
  frequencyLabel,
  LISTING_STATUS_LABEL,
  photoUrl,
  qualityLabel,
  REQUEST_STATUS_LABEL,
  type BuyRequest,
  type Listing,
} from "@/lib/market";

function Head({ icon, crop, photo, title, sub, badge, main }: { icon: string; crop?: string; photo?: string | null; title: string; sub: string; badge?: string | null; main?: boolean }) {
  // Trang chi tiết (không phải thẻ trong danh sách): tên hàng là tiêu đề chính
  const Heading = main ? "h1" : "h3";
  return (
    <div className="flex items-center gap-3">
      {photo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={photoUrl(photo)} alt="" loading="lazy" className="h-16 w-16 shrink-0 rounded-2xl object-cover" />
      ) : (
        <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-mint text-4xl" aria-hidden>
          <CropThumb k={crop} icon={icon} size="h-14 w-14" text="text-4xl" />
        </span>
      )}
      <div className="min-w-0 flex-1">
        <Heading className="text-lg leading-tight font-bold">{title}</Heading>
        {sub && <p className="line-clamp-2 leading-tight text-stone-600">{sub}</p>}
      </div>
      {badge && <span className="shrink-0 rounded-full bg-stone-100 px-3 py-1 text-sm font-semibold text-stone-700">{badge}</span>}
    </div>
  );
}

/** Card tin bán nông sản: giá to nhất, rồi số lượng, ngày có hàng, khoảng cách, chất lượng. */
export function ListingCard({
  l,
  distance,
  ownerName,
  ownerRating,
  ownerExpert = false,
  children,
  link = true,
  head,
}: {
  l: Listing;
  distance?: string | null;
  ownerName?: string | null;
  ownerRating?: string | null;
  /** Chủ ruộng có huy hiệu Nông dân giỏi. */
  ownerExpert?: boolean;
  children?: React.ReactNode;
  link?: boolean;
  /** Dải loại tin + người đăng (bảng tin); có thì dòng phụ không lặp lại tên, xã. */
  head?: React.ReactNode;
}) {
  const title = l.crop_label + (l.variety ? `, ${l.variety}` : "");
  const owner = ownerName && ownerExpert && !l.for_name ? `${ownerName}, Nông dân giỏi` : postedByLine(ownerName, l.for_name);
  const sub = head ? "" : [owner, ownerRating, l.commune].filter(Boolean).join(", ");
  const body = (
    <>
      <Head icon={cropIcon(l.crop)} crop={l.crop === "khac" ? l.crop_label : l.crop} photo={l.photos[0]} title={title} sub={sub} badge={l.status !== "open" ? LISTING_STATUS_LABEL[l.status] : null} main={!link} />
      <p className="text-3xl leading-tight font-extrabold text-brand-dark">{formatPricePerKg(l.price_per_kg)}</p>
      <p className="flex flex-wrap gap-x-4 gap-y-1 text-stone-800">
        <span><Ico e="⚖" /> {formatQty(l.quantity_kg)}</span>
        <span><Ico e="📅" /> Có hàng {formatDateVN(l.ready_from).toLowerCase()}</span>
        {distance && <span><Ico e="📍" /> {distance}</span>}
      </p>
      {link && seedLine(l) && <p className="text-stone-800" data-testid="seed-line"><Ico e="🌱" /> {seedLine(l)}</p>}
      {l.quality.length > 0 && (
        <p className="flex flex-wrap gap-1.5">
          {l.quality.map((q) => (
            <span key={q} className="tag">{qualityLabel(q)}</span>
          ))}
        </p>
      )}
    </>
  );
  return (
    <article className="card flex flex-col gap-3">
      {head}
      {link ? (
        <Link href={`/cho/${l.id}`} className="flex flex-col gap-3">
          {body}
        </Link>
      ) : (
        body
      )}
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </article>
  );
}

/** Card tin cần mua của thương lái: giá mua, số lượng, mua lâu dài hay 1 lần, yêu cầu chất lượng. */
export function RequestCard({
  r,
  distance,
  buyerName,
  buyerKind,
  buyerRating,
  missing = [],
  children,
  link = true,
  head,
}: {
  r: BuyRequest;
  distance?: string | null;
  buyerName?: string | null;
  buyerKind?: string | null;
  buyerRating?: string | null;
  /** Yêu cầu chất lượng mà người xem chưa có (theo tin bán gần nhất của họ). */
  missing?: string[];
  children?: React.ReactNode;
  link?: boolean;
  /** Dải loại tin + người đăng (bảng tin); có thì dòng phụ không lặp lại tên, xã. */
  head?: React.ReactNode;
}) {
  const title = `Cần mua ${r.crop_label}` + (r.variety ? `, ${r.variety}` : "");
  const sub = head ? "" : [buyerName, buyKind(buyerKind)?.label, buyerRating, r.commune && buyerName?.includes(r.commune) ? null : r.commune].filter(Boolean).join(", ");
  const body = (
    <>
      <Head icon="🛻" title={title} sub={sub} badge={r.status !== "open" ? REQUEST_STATUS_LABEL[r.status] : null} main={!link} />
      <p className="text-3xl leading-tight font-extrabold text-brand-dark">{formatPriceRange(r.price_min, r.price_max).replace(" đến ", " tới ")}</p>
      <p className="flex flex-wrap gap-x-4 gap-y-1 text-stone-800">
        <span><Ico e="⚖" /> {needQty(r)}</span>
        <span><Ico e="🔁" /> {frequencyLabel(r.frequency)}</span>
        <span><Ico e="📅" /> Từ {formatDateVN(r.need_from).toLowerCase()}</span>
        {r.truck && <span><Ico e="🚚" /> {r.truck === "buyer" ? "Tới ruộng lấy" : "Chủ ruộng chở tới"}</span>}
        {distance && <span><Ico e="📍" /> {distance}</span>}
      </p>
      {r.quality_req.length > 0 && (
        <p className="flex flex-wrap gap-1.5">
          {r.quality_req.map((q) => (
            <span key={q} className={missing.includes(q) ? "rounded-full bg-amber-100 px-2.5 py-0.5 text-sm font-semibold text-amber-900" : "tag"}>
              {missing.includes(q) ? <><Ico e="⚠" /> </> : ""}
              {qualityLabel(q)}
            </span>
          ))}
        </p>
      )}
      {r.quality_note && <p className="text-stone-700"><Ico e="📏" /> {r.quality_note}</p>}
    </>
  );
  return (
    <article className="card flex flex-col gap-3">
      {head}
      {link ? (
        <Link href={`/cho/can-mua/${r.id}`} className="flex flex-col gap-3">
          {body}
        </Link>
      ) : (
        body
      )}
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </article>
  );
}
