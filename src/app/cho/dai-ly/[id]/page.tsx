import { Ico } from "@/components/ico";
import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AppNav } from "@/components/app-nav";
import { Loading } from "@/components/loading";
import { ReportButton } from "@/components/report-button";
import { ShopContact } from "@/components/shop-contact";
import { SupplyThumb } from "@/components/supply-thumb";
import { formatDateVN, nextStepFor, todayVN } from "@/lib/constants";
import { vnd } from "@/lib/prices";
import { getCurrentProfile } from "@/lib/supabase/server";
import { cropsText, daysOld, OLD_PRICE_DAYS, SUPPLY_KINDS, supplyKind } from "@/lib/supplies";
import { loadShopsNear, loadSupplies } from "@/lib/supplies-load";
import { reviewShop } from "../../vat-tu/actions";

const PAGE = 40;

/** Trang của một đại lý: chỗ ở, giấy tờ, bà con khen, các món đang bán. */
async function ShopPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ loai?: string; xem?: string }> }) {
  const { supabase, userId, profile } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  const next = nextStepFor(profile);
  if (next !== "/trang-chu") redirect(next);
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const sp = await searchParams;
  const own = id === userId;
  const [[s], every, { data: called }, { data: mine }] = await Promise.all([
    loadShopsNear(supabase, profile!, todayVN(), { ids: [id] }),
    loadSupplies(supabase, [id]),
    supabase.from("contacts").select("id").eq("from_id", userId).eq("to_id", id).limit(1),
    supabase.from("shop_reviews").select("good, invoice").eq("shop_id", id).eq("buyer_id", userId).maybeSingle(),
  ]);
  if (!s) notFound();
  // Đại lý coi trang mình thì cũng chỉ thấy đúng những gì bà con thấy
  const products = every.filter((p) => !p.hidden && (p.kind !== "thuoc" || s.licensed));
  const kinds = SUPPLY_KINDS.filter((k) => products.some((p) => p.kind === k.value));
  const kind = kinds.find((k) => k.value === supplyKind(sp.loai)?.value) ?? null;
  const list = products.filter((p) => !kind || p.kind === kind.value).sort((a, b) => Number(b.in_stock) - Number(a.in_stock));
  const pages = Math.max(1, Math.min(25, Number.parseInt(sp.xem ?? "1", 10) || 1));
  const href = (loai: string | null, xem?: number) => {
    const q = new URLSearchParams();
    if (loai) q.set("loai", loai);
    if (xem) q.set("xem", String(xem));
    return `/cho/dai-ly/${id}${q.size ? `?${q}` : ""}`;
  };
  const fact = (title: string, sub: string) => (
    <li key={title} className="flex gap-3"><span className="text-2xl text-brand"><Ico e="✅" /></span><span><b className="block text-lg leading-tight">{title}</b><span className="text-stone-700">{sub}</span></span></li>
  );
  const facts = [
    s.licensed && fact("Có giấy được bán thuốc", `Quản trị viên đã coi ảnh giấy, hạn tới ${formatDateVN(s.licensed).toLowerCase()}`),
    s.stats.invoice > 0 && fact("Có đưa hóa đơn", `${s.stats.invoice} người mua ghi vậy`),
    s.stats.bought > 0 && fact(`${s.stats.good} trên ${s.stats.bought} người khen`, "Chỉ tính người đã gọi đại lý trên app"),
    s.delivers && fact("Giao tận ruộng", "Hỏi đại lý mua bao nhiêu thì giao"),
    s.credit && fact("Cho mua thiếu", "Hỏi rõ giá mua thiếu trước khi lấy hàng"),
  ].filter(Boolean);

  return (
    <div className="flex flex-col gap-4 pt-4">
      <Link href={own ? "/cua-hang" : "/cho/vat-tu"} className="back"><Ico e="←" /> {own ? "Cửa hàng của tôi" : "Vật tư"}</Link>
      <header className="flex flex-col gap-1">
        <h1 className="text-3xl leading-tight font-extrabold text-brand">{s.name}</h1>
        <p><Ico e="📍" /> {[s.address, s.commune, own ? null : s.distance].filter(Boolean).join(", ")}</p>
        {s.hours && <p><Ico e="🕘" /> Mở cửa {s.hours}</p>}
        {s.bio && <p className="whitespace-pre-line text-stone-700">{s.bio}</p>}
      </header>
      {!own && <ShopContact shop={s.id} phone={s.phone} />}
      {facts.length > 0 && <ul className="card flex flex-col gap-3">{facts}</ul>}

      {!own && (called?.length ?? 0) > 0 && (
        <details className="card" open={!mine} data-testid="shop-review">
          <summary className="cursor-pointer text-lg font-bold">{mine ? `Bạn đã ghi: ${mine.good ? "mua ở đây, ưng" : "mua ở đây, chưa ưng"}` : "Bạn đã mua ở đây chưa?"}</summary>
          <form action={reviewShop} className="mt-3 flex flex-col gap-3">
            <input type="hidden" name="shop" value={s.id} />
            <label className="flex min-h-12 items-center gap-3 text-lg"><input type="checkbox" name="invoice" value="1" defaultChecked={mine?.invoice} className="h-6 w-6 accent-[#007e2f]" /> Đại lý có đưa hóa đơn</label>
            <div className="grid grid-cols-2 gap-2">
              <button name="good" value="1" className="btn-primary"><Ico e="👍" /> Mua, ưng</button>
              <button name="good" value="0" className="btn-line">Mua, chưa ưng</button>
            </div>
            <p className="text-stone-600">Chưa mua thì bỏ qua. Bà con chỉ thấy số người, không thấy tên bạn.</p>
          </form>
        </details>
      )}

      {kinds.length > 1 && (
        <nav className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none]" aria-label="Loại hàng">
          {[null, ...kinds].map((k) => <Link key={k?.value ?? "all"} href={href(k?.value ?? null)} scroll={false} aria-current={kind?.value === k?.value ? "true" : undefined} className={`chip px-4! whitespace-nowrap ${kind?.value === k?.value ? "bg-brand! text-white!" : ""}`}>{k?.label ?? "Tất cả"}</Link>)}
        </nav>
      )}
      {list.length === 0 && <p className="rounded-2xl bg-stone-50 p-4 text-lg">Đại lý chưa đăng món nào. Bạn gọi hỏi nhé.</p>}
      <ul className="flex flex-col gap-3">
        {list.slice(0, pages * PAGE).map((p) => (
          <li key={p.id}>
            <Link href={`/cho/vat-tu/${p.id}`} className="card flex items-center gap-3" data-testid="shop-product">
              <SupplyThumb p={p} />
              <span className="flex min-w-0 flex-1 flex-col">
                <b className="text-lg leading-tight">{p.name}</b>
                {p.pack && <span className="text-stone-700">{p.pack}</span>}
                <span className="text-xl font-extrabold text-brand">{p.price != null ? vnd(p.price) : "Gọi hỏi giá"}</span>
                {cropsText(p.crops) && <span className="line-clamp-1 text-stone-700">{cropsText(p.crops)}</span>}
                {!p.in_stock ? <span className="font-semibold text-amber-800">Đang hết hàng</span> : p.price != null && daysOld(p.price_at) >= OLD_PRICE_DAYS && <span className="font-semibold text-amber-800">Giá đã lâu, nên hỏi lại</span>}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {list.length > pages * PAGE && <Link href={href(kind?.value ?? null, pages + 1)} scroll={false} className="btn-line">Xem thêm</Link>}
      {!own && <ReportButton profileId={s.id} market what={s.name} />}
    </div>
  );
}

export default function DealerPage({ params, searchParams }: PageProps<"/cho/dai-ly/[id]">) {
  return (
    <>
      <Suspense fallback={<Loading />}>
        <ShopPage params={params} searchParams={searchParams as Promise<{ loai?: string; xem?: string }>} />
      </Suspense>
      <AppNav />
    </>
  );
}
