import { Ico } from "@/components/ico";
import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AppNav } from "@/components/app-nav";
import { Loading } from "@/components/loading";
import { ReportButton } from "@/components/report-button";
import { ShopContact } from "@/components/shop-contact";
import { SupplyThumb } from "@/components/supply-thumb";
import { nextStepFor, todayVN } from "@/lib/constants";
import { readKm } from "@/lib/market-crops";
import { vnd } from "@/lib/prices";
import { getCurrentProfile } from "@/lib/supabase/server";
import { cropsText, daysOld, matchItem, OLD_PRICE_DAYS, priceAge, sameKey, SUPPLY_COLUMNS, supplyKind, type Supply } from "@/lib/supplies";
import { loadShopsNear, loadSupplies } from "@/lib/supplies-load";
import { findInput } from "@/lib/thuoc";
import { loadInputPrices } from "@/lib/thuoc-load";
import { hideSupply } from "../actions";

/** Một món: hình, công dụng, dùng cho cây nào, và giá ở từng đại lý quanh đây. */
async function Product({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ km?: string }> }) {
  const { supabase, userId, profile } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  const next = nextStepFor(profile);
  if (next !== "/trang-chu") redirect(next);
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { data } = await supabase.from("supply_products").select(SUPPLY_COLUMNS).eq("id", id).maybeSingle();
  if (!data) notFound();
  const p = data as Supply;
  const me = profile!;
  const today = todayVN();
  const [near, own] = await Promise.all([loadShopsNear(supabase, me, today, { km: readKm((await searchParams).km, 30) }), loadShopsNear(supabase, me, today, { ids: [p.owner_id] })]);
  const shops = near.some((s) => s.id === p.owner_id) ? near : [...near, ...own];
  const item = matchItem(p.name);
  const [same, prices] = await Promise.all([loadSupplies(supabase, shops.map((s) => s.id), p.kind), item ? loadInputPrices(supabase, me) : Promise.resolve([])]);
  const shopOf = new Map(shops.map((s) => [s.id, s]));
  const key = sameKey(p);
  const offers = same.filter((x) => sameKey(x) === key && !x.hidden).map((x) => ({ x, s: shopOf.get(x.owner_id)! }))
    .sort((a, b) => Number(b.x.in_stock) - Number(a.x.in_stock) || (a.x.price ?? Infinity) - (b.x.price ?? Infinity) || (a.s.km ?? 9999) - (b.s.km ?? 9999));
  // Đại lý này chưa có hình, chưa ghi công dụng thì mượn của chỗ khác bán cùng món
  const photo = p.photo ? p : (offers.find((o) => o.x.photo)?.x ?? p);
  const uses = p.uses ? null : offers.find((o) => o.x.uses);
  const fresh = offers.filter((o) => o.x.in_stock && o.x.price != null && daysOld(o.x.price_at) < OLD_PRICE_DAYS);
  const cheapest = fresh.length > 1 ? Math.min(...fresh.map((o) => o.x.price!)) : null;
  const paid = item ? prices.find((r) => r.item === item.key) : null;
  const kind = supplyKind(p.kind)!;

  return (
    <div className="flex flex-col gap-4 pt-4">
      <Link href={`/cho/vat-tu?loai=${p.kind}`} className="back"><Ico e="←" /> {kind.label}</Link>
      <div className="flex justify-center rounded-3xl border border-stone-200 bg-white p-3"><SupplyThumb p={photo} size="h-60 w-full" icon="text-8xl" /></div>
      <header>
        <h1 className="text-3xl leading-tight font-extrabold text-brand">{p.name}</h1>
        {p.pack && <p className="text-lg">{p.pack}</p>}
      </header>
      {p.hidden && <p className="rounded-2xl bg-red-50 p-3 text-red-900">Món này đang bị ẩn.</p>}
      <dl className="card flex flex-col gap-3">
        <div><dt className="text-stone-600">Công dụng ({uses ? `${uses.s.name} ghi` : "đại lý ghi"})</dt><dd className="text-lg whitespace-pre-line">{p.uses ?? uses?.x.uses ?? "Đại lý chưa ghi, bạn hỏi trước khi mua."}</dd></div>
        {(p.kind === "phan" || p.kind === "thuoc" || p.crops.length > 0) && <div><dt className="text-stone-600">Dùng cho cây</dt><dd className="text-lg font-semibold">{cropsText(p.crops) ?? "Đại lý chưa ghi, bạn hỏi trước khi mua."}</dd></div>}
      </dl>
      {p.kind === "thuoc" && (
        <p className="rounded-2xl bg-amber-50 p-4 text-amber-950">
          Đọc nhãn trên gói trước khi pha: đúng cây, đúng liều, đủ ngày cách ly. <Link href="/thuoc/kiem-tra" className="font-semibold underline">Chụp nhãn để kiểm tra</Link>
        </p>
      )}

      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-bold">{offers.length > 1 ? `${offers.length} chỗ bán quanh đây` : "Chỗ bán"}</h2>
        {offers.map(({ x, s }) => (
          <article key={x.id} className="card flex flex-col gap-3" data-testid="offer">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <Link href={`/cho/dai-ly/${s.id}`} className="text-lg leading-tight font-bold underline decoration-stone-300">{s.name}</Link>
                <p className="text-stone-700">{[s.distance ?? s.commune, priceAge(x.price_at)].filter(Boolean).join(", ")}</p>
              </div>
              <div className="shrink-0 text-right">
                <p className="text-xl font-extrabold text-brand">{x.price != null ? vnd(x.price) : "Gọi hỏi giá"}</p>
                {cheapest != null && x.price === cheapest && x.in_stock && daysOld(x.price_at) < OLD_PRICE_DAYS && <p className="font-bold text-green-800">Rẻ nhất</p>}
              </div>
            </div>
            {(s.delivers || s.credit) && <p className="text-stone-700">{[s.delivers && "Giao tận ruộng", s.credit && "Cho mua thiếu"].filter(Boolean).join(", ")}</p>}
            {!x.in_stock && <p className="font-semibold text-amber-800">Đang hết hàng.</p>}
            {x.in_stock && x.price != null && daysOld(x.price_at) >= OLD_PRICE_DAYS && <p className="font-semibold text-amber-800">Giá đã lâu, nên gọi hỏi lại.</p>}
            {s.id === userId ? <Link href={`/cua-hang/${x.id}`} className="btn-soft">Sửa món này</Link> : <ShopContact shop={s.id} phone={s.phone} product={x.id} />}
          </article>
        ))}
      </section>
      {paid && item && (
        <Link href={`/thuoc/gia?mon=${item.key}`} className="rounded-2xl bg-stone-50 p-4">
          Bà con quanh đây mua {findInput(item.key)?.label}: chừng <b>{vnd(paid.median)}</b> một {item.unit}, {paid.reporters} người báo.
        </Link>
      )}
      {me.is_admin && (
        <form action={hideSupply}>
          <input type="hidden" name="id" value={p.id} />
          <input type="hidden" name="hide" value={p.hidden ? "0" : "1"} />
          <button className="btn-line w-full">{p.hidden ? "Quản trị: hiện lại món này" : "Quản trị: ẩn món này"}</button>
        </form>
      )}
      {p.owner_id !== userId && <ReportButton profileId={p.owner_id} market what={`${p.name} của ${shopOf.get(p.owner_id)?.name ?? "đại lý"}`} />}
    </div>
  );
}

export default function ProductPage({ params, searchParams }: PageProps<"/cho/vat-tu/[id]">) {
  return (
    <>
      <Suspense fallback={<Loading />}>
        <Product params={params} searchParams={searchParams as Promise<{ km?: string }>} />
      </Suspense>
      <AppNav />
    </>
  );
}
