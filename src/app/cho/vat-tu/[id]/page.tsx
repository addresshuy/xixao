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
import { vnd } from "@/lib/prices";
import { getCurrentProfile } from "@/lib/supabase/server";
import { cropsText, daysOld, OLD_PRICE_DAYS, priceAge, SUPPLY_COLUMNS, type Supply } from "@/lib/supplies";
import { loadShopsNear } from "@/lib/supplies-load";
import { hideSupply } from "../actions";

/** Một món của một đại lý: hình, giá, công dụng, dùng cho cây nào. */
async function Product({ params }: { params: Promise<{ id: string }> }) {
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
  const [s] = await loadShopsNear(supabase, me, today, { ids: [p.owner_id] });
  if (!s) notFound();
  const own = s.id === userId;
  const old = p.in_stock && p.price != null && daysOld(p.price_at) >= OLD_PRICE_DAYS;

  return (
    <div className="flex flex-col gap-4 pt-4">
      <Link href={`/cho/dai-ly/${s.id}`} className="back"><Ico e="←" /> {s.name}</Link>
      <div className="flex justify-center rounded-3xl border border-stone-200 bg-white p-3"><SupplyThumb p={p} size="h-60 w-full" icon="text-8xl" /></div>
      <header>
        <h1 className="text-3xl leading-tight font-extrabold text-brand">{p.name}</h1>
        {p.pack && <p className="text-lg">{p.pack}</p>}
        <p className="mt-1 text-3xl font-extrabold">{p.price != null ? vnd(p.price) : "Gọi hỏi giá"}</p>
        {p.price != null && <p className="text-stone-700">Giá {priceAge(p.price_at)}</p>}
        {!p.in_stock && <p className="font-semibold text-amber-800">Đang hết hàng.</p>}
        {old && <p className="font-semibold text-amber-800">Giá đã lâu, nên gọi hỏi lại.</p>}
      </header>
      {p.hidden && <p className="rounded-2xl bg-red-50 p-3 text-red-900">Món này đang bị ẩn.</p>}
      <dl className="card flex flex-col gap-3">
        <div><dt className="text-stone-600">Công dụng (đại lý ghi)</dt><dd className="text-lg whitespace-pre-line">{p.uses ?? "Đại lý chưa ghi, bạn hỏi trước khi mua."}</dd></div>
        <div><dt className="text-stone-600">Dùng cho cây</dt><dd className="text-lg font-semibold">{cropsText(p.crops) ?? "Đại lý chưa ghi, bạn hỏi trước khi mua."}</dd></div>
      </dl>
      {p.kind === "thuoc" && (
        <p className="rounded-2xl bg-amber-50 p-4 text-amber-950">
          Đọc nhãn trên gói trước khi pha: đúng cây, đúng liều, đủ ngày cách ly. <Link href="/thuoc/kiem-tra" className="font-semibold underline">Chụp nhãn để kiểm tra</Link>
        </p>
      )}

      <section className="card flex flex-col gap-3" data-testid="seller">
        <div>
          <Link href={`/cho/dai-ly/${s.id}`} className="text-lg leading-tight font-bold underline decoration-stone-300">{s.name}</Link>
          <p className="text-stone-700">{[s.address, own ? s.commune : (s.distance ?? s.commune)].filter(Boolean).join(", ")}</p>
          {(s.delivers || s.credit) && <p className="text-stone-700">{[s.delivers && "Giao tận ruộng", s.credit && "Cho mua thiếu"].filter(Boolean).join(", ")}</p>}
        </div>
        {own ? <Link href={`/cua-hang/${p.id}`} className="btn-soft">Sửa món này</Link> : <ShopContact shop={s.id} phone={s.phone} product={p.id} />}
      </section>
      <Link href={`/cho/dai-ly/${s.id}`} className="btn-line">Xem món khác của đại lý này</Link>
      {me.is_admin && (
        <form action={hideSupply}>
          <input type="hidden" name="id" value={p.id} />
          <input type="hidden" name="hide" value={p.hidden ? "0" : "1"} />
          <button className="btn-line w-full">{p.hidden ? "Quản trị: hiện lại món này" : "Quản trị: ẩn món này"}</button>
        </form>
      )}
      {!own && <ReportButton profileId={s.id} market what={`${p.name} của ${s.name}`} />}
    </div>
  );
}

export default function ProductPage({ params }: PageProps<"/cho/vat-tu/[id]">) {
  return (
    <>
      <Suspense fallback={<Loading />}>
        <Product params={params} />
      </Suspense>
      <AppNav />
    </>
  );
}
