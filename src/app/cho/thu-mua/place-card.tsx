import Link from "next/link";
import { Ico } from "@/components/ico";
import type { BuyPlace } from "@/lib/buy-places";
import { buyerHasTruck } from "@/lib/deal";
import { buyKind } from "@/lib/retail";
import { formatRating } from "@/lib/specialties";

/** Một nơi thu mua trong danh sách: nhãn loại, tên, gần xa, sao; phần dưới là giá đang mua. */
export function PlaceCard({ s, children }: { s: BuyPlace; children: React.ReactNode }) {
  const k = buyKind(s.buy_kind)!;
  return (
    <Link href={`/cho/thu-mua/${s.id}`} className="card flex flex-col gap-2" data-testid="place-card">
      <span className="flex items-center gap-3">
        <span className="flex h-15 w-15 shrink-0 items-center justify-center rounded-2xl bg-mint text-3xl text-brand"><Ico e={k.icon} /></span>
        <span className="min-w-0 flex-1">
          <span className="tag">{k.label}</span>
          <b className="mt-1 block text-lg leading-tight">{s.name}</b>
          <span className="text-stone-700">{[s.distance ? `Cách ${s.distance.toLowerCase()}` : s.commune, formatRating(s.rating_avg, s.rating_count) ?? "chưa có sao"].filter(Boolean).join(", ")}</span>
        </span>
      </span>
      {children}
      <span className="flex flex-wrap gap-1.5">
        <span className="tag"><Ico e="🚚" /> {buyerHasTruck(s) ? "Có xe tới ruộng" : "Bạn chở tới"}</span>
        {s.stats.deals > 0 && <span className="tag">Đã mua của {s.stats.people} bà con</span>}
      </span>
    </Link>
  );
}
