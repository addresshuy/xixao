import Link from "next/link";
import type { Shop } from "@/lib/supplies-load";

const tagsOf = (s: Shop) => [s.licensed && "Có giấy bán thuốc", s.delivers && "Giao tận ruộng", s.credit && "Cho mua thiếu"].filter((x): x is string => !!x);
const praise = (s: Shop) => (s.stats.bought ? `${s.stats.bought} bà con đã mua, ${s.stats.good} người khen` : "Chưa có ai khen trên app");

/** Một đại lý trong danh sách. `names`: các món khớp với chữ đang tìm; giá thì vào trang đại lý mới thấy. */
export function ShopCard({ s, count, names, query }: { s: Shop; count: number; names: string[]; query: { loai?: string; q?: string } }) {
  const qs = new URLSearchParams(Object.entries(query).filter((e): e is [string, string] => !!e[1]));
  const tags = tagsOf(s);
  return (
    <Link href={`/cho/dai-ly/${s.id}${qs.size ? `?${qs}` : ""}`} className="card flex flex-col gap-2" data-testid="shop-card">
      <span className="flex items-baseline justify-between gap-2">
        <b className="text-lg leading-tight">{s.name}</b>
        <span className="shrink-0 text-stone-700">{s.distance ?? s.commune}</span>
      </span>
      {names.length > 0 && <span>Có {names.slice(0, 3).join(", ")}{names.length > 3 ? ` và ${names.length - 3} món nữa` : ""}</span>}
      <span className="text-stone-700">{count ? `${count} món` : "Chưa đăng món nào"}. {praise(s)}</span>
      {tags.length > 0 && <span className="flex flex-wrap gap-1.5">{tags.map((t) => <span key={t} className="tag">{t}</span>)}</span>}
    </Link>
  );
}
