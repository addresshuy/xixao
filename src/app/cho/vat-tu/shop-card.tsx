import Link from "next/link";
import type { Shop } from "@/lib/supplies-load";

export const shopTags = (s: Shop) => [s.licensed && "Có giấy bán thuốc", s.delivers && "Giao tận ruộng", s.credit && "Cho mua thiếu"].filter((x): x is string => !!x);
export const shopPraise = (s: Shop) => (s.stats.bought ? `${s.stats.bought} bà con đã mua, ${s.stats.good} người khen` : "Chưa có ai khen trên app");

export function ShopCard({ s, count }: { s: Shop; count: number }) {
  return (
    <Link href={`/cho/dai-ly/${s.id}`} className="card flex flex-col gap-2" data-testid="shop-card">
      <span className="flex items-baseline justify-between gap-2">
        <b className="text-lg leading-tight">{s.name}</b>
        <span className="shrink-0 text-stone-700">{s.distance ?? s.commune}</span>
      </span>
      <span className="text-stone-700">{count} món. {shopPraise(s)}</span>
      {shopTags(s).length > 0 && <span className="flex flex-wrap gap-1.5">{shopTags(s).map((t) => <span key={t} className="tag">{t}</span>)}</span>}
    </Link>
  );
}
