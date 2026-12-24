import { Truck, Wallet } from "lucide-react";
import Link from "next/link";
import { CropThumb } from "@/components/crop-thumb";
import { MarketContact } from "@/components/market-contact";
import { buyerHasTruck } from "@/lib/deal";
import { formatDistance, type Place } from "@/lib/geo";
import { contactPhone } from "@/lib/help";
import { cropIcon, formatQty } from "@/lib/market";
import { marketKey } from "@/lib/market-crops";
import { loadBoard } from "@/lib/price-board";
import { PRICE_KM, priceCrop, priceHref, refOf, vnd, vnd100 } from "@/lib/prices";
import type { createClient } from "@/lib/supabase/server";
import { openListings, within } from "../cho/near";

type Supabase = Awaited<ReturnType<typeof createClient>>;
type Me = Place & { id: string; buy_crops: string[] | null; buy_radius_km: number | null; vehicles: string[]; haul_on: boolean; buy_truck: boolean | null };

/** Đầu trang Tin xóm của thương lái: giá mua hôm nay, rồi hàng đang bán quanh đây, giá thấp lên trước. */
export async function BuyerHome({ supabase, me }: { supabase: Supabase; me: Me }) {
  const km = Math.min(50, Math.max(10, me.buy_radius_km ?? PRICE_KM));
  const [week, day, { rows }] = await Promise.all([loadBoard(supabase, me), loadBoard(supabase, me, false, 1), openListings(supabase, me.id)]);
  const mine = new Set(me.buy_crops ?? []);
  const prices = week
    .map((r) => {
      const c = priceCrop(r.crop);
      // Có người báo trong 24 giờ thì lấy giá đó và so với 24 giờ trước; không thì giá cả tuần
      const d = day.find((x) => x.crop === r.crop && x.median != null);
      const now = d ?? r;
      if (!c || now.median == null) return null;
      return { key: r.crop, label: c.label, icon: c.icon, price: now.median, low: now.low, high: now.high, diff: d?.prev_median != null ? d.median! - d.prev_median : null, today: !!d };
    })
    .filter((x) => x != null)
    .sort((a, b) => Number(mine.has(b.key)) - Number(mine.has(a.key)))
    .slice(0, mine.size ? Math.max(3, Math.min(5, mine.size)) : 4);

  const goods = within(me, rows.filter((l) => !mine.size || mine.has(l.crop)), km)
    .sort((a, b) => (a.item.price_per_kg ?? Infinity) - (b.item.price_per_kg ?? Infinity) || (a.km ?? 999) - (b.km ?? 999))
    .slice(0, 4);
  // Rẻ hơn giá tham khảo quanh đây bao nhiêu, làm tròn 100đ
  const under = (l: (typeof goods)[number]["item"]) => {
    const ref = refOf(week, marketKey(l.crop, l.crop_label));
    return ref && l.price_per_kg ? Math.round((ref.price - l.price_per_kg) / 100) * 100 : 0;
  };

  return (
    <div className="flex flex-col gap-4">
      {me.buy_truck == null && !buyerHasTruck(me) && (
        <Link href="/ho-so/xe-thu-mua" className="flex items-center gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4" data-testid="ask-truck">
          <Truck aria-hidden className="h-8 w-8 shrink-0 text-brand" />
          <span><b className="block text-lg leading-tight">Bạn có xe tới lấy hàng không?</b>Ghi một lần, bà con biết khỏi tìm xe.</span>
        </Link>
      )}
      <section className="flex flex-col gap-3" data-testid="buyer-prices">
        <h2 className="text-xl font-bold">Giá mua hôm nay</h2>
        {prices.length > 0 ? (
          <ul className="card py-1!">
            {prices.map((p) => (
              <li key={p.key} className="border-b border-stone-200 last:border-0">
                <Link href={priceHref(p.key)} className="flex items-center gap-3 py-3">
                  <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-mint" aria-hidden><CropThumb k={p.key} icon={p.icon} size="h-12 w-12" text="text-3xl" /></span>
                  <span className="min-w-0 flex-1">
                    <b className="block text-lg leading-tight">{p.label}</b>
                    {p.low != null && p.high != null && p.high > p.low && <span className="text-stone-600">Từ {vnd100(p.low)} tới {vnd100(p.high)}</span>}
                  </span>
                  <span className="shrink-0 text-right">
                    <b className="block text-xl font-extrabold text-brand-dark">{vnd(p.price)}</b>
                    {p.diff != null ? (
                      <span className={`font-semibold ${p.diff > 0 ? "text-brand-dark" : p.diff < 0 ? "text-red-700" : "text-stone-600"}`}>{p.diff > 0 ? `tăng ${vnd(p.diff)}` : p.diff < 0 ? `giảm ${vnd(-p.diff)}` : "như hôm qua"}</span>
                    ) : (
                      <span className="text-stone-600">{p.today ? "mới báo" : "trong tuần"}</span>
                    )}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-2xl bg-stone-50 p-4 text-stone-700">Tuần này quanh đây chưa ai báo giá.</p>
        )}
        <p className="text-stone-600">Giá một ký mua tại ruộng, trong {PRICE_KM} cây số.</p>
        <Link href="/gia/bao" className="btn-soft"><Wallet aria-hidden className="h-6 w-6" /> Báo giá tôi đang mua</Link>
      </section>
      <section className="flex flex-col gap-3" data-testid="buyer-goods">
        <h2 className="text-xl font-bold">Hàng đang bán, giá thấp trước</h2>
        {goods.length === 0 && <p className="rounded-2xl bg-stone-50 p-4 text-stone-700">Quanh đây chưa có ai đăng bán {mine.size ? "loại bạn mua" : "hàng"}. Có tin mới app báo bạn ngay.</p>}
        {goods.map(({ item: l, km: far, sameCommune }) => {
          const u = under(l);
          const dist = formatDistance(far, sameCommune);
          const name = [l.crop_label, l.variety].filter(Boolean).join(" ");
          return (
            <article key={l.id} className="card flex flex-col gap-3" data-testid="buyer-good">
              <Link href={`/cho/${l.id}`} className="flex items-center gap-3">
                <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-mint" aria-hidden><CropThumb k={marketKey(l.crop, l.crop_label)} icon={cropIcon(l.crop)} size="h-14 w-14" text="text-4xl" /></span>
                <span className="min-w-0">
                  <b className="block text-lg leading-tight">{name}</b>
                  <span className="text-stone-600">{[l.owner?.full_name, formatQty(l.quantity_kg), dist && `cách ${dist}`].filter(Boolean).join(", ")}</span>
                </span>
              </Link>
              <p className="text-2xl font-extrabold text-brand-dark">{l.price_per_kg ? <>{vnd(l.price_per_kg)} <span className="text-base font-semibold text-stone-600">một ký</span></> : <span className="text-lg">Giá hai bên nói chuyện</span>}</p>
              {u > 0 && <p className="-mt-2 font-semibold text-brand-dark">Thấp hơn giá quanh đây {vnd(u)}</p>}
              <MarketContact toId={l.owner_id} phone={contactPhone(l.for_phone, l.owner?.phone) ?? null} name={l.owner?.full_name} listing={l.id} lot={`${name}, ${formatQty(l.quantity_kg)}`} buying />
            </article>
          );
        })}
        <Link href="/cho" className="btn-line">Xem hết hàng trong chợ</Link>
      </section>
    </div>
  );
}
