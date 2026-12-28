import { Ico } from "@/components/ico";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AppNav } from "@/components/app-nav";
import { CropThumb } from "@/components/crop-thumb";
import { Loading } from "@/components/loading";
import { loadBuyPlaces } from "@/lib/buy-places";
import { nextStepFor } from "@/lib/constants";
import { formatPriceRange } from "@/lib/market";
import { marketCropInfo, marketKey } from "@/lib/market-crops";
import { norm } from "@/lib/pests";
import { BUY_KINDS, buyKind, needQty } from "@/lib/retail";
import { getCurrentProfile } from "@/lib/supabase/server";
import { priceAge } from "@/lib/supplies";
import { MarketTop } from "../market-top";
import { PlaceCard } from "./place-card";

type Search = { loai?: string; noi?: string; q?: string; km?: string; xem?: string };
const KMS = [30, 50, 100] as const;
const PAGE = 15;

/** Nơi thu mua: bà con xem chợ đầu mối, siêu thị, bách hoá, vựa lớn nào đang mua gì, giá bao nhiêu, rồi vào từng nơi để chào hàng. */
async function Places({ searchParams }: { searchParams: Promise<Search> }) {
  const { supabase, userId, profile } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  const next = nextStepFor(profile);
  if (next !== "/trang-chu") redirect(next);
  const p = profile!;
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().slice(0, 40);
  const km = sp.km === "moi-noi" ? null : (KMS.find((k) => String(k) === sp.km) ?? 50);
  const kind = buyKind(sp.noi)?.value ?? null;
  const [places, { data: plots }] = await Promise.all([
    loadBuyPlaces(supabase, p, { km }),
    p.role === "farmer" ? supabase.from("plots").select("crop, crop_name").eq("owner_id", userId).eq("status", "growing") : Promise.resolve({ data: [] }),
  ]);
  const growing = new Set((plots ?? []).map((x) => marketKey(x.crop as string, x.crop_name as string | null)));

  // Loại đang có người mua; loại mình đang trồng đứng trước
  const count = new Map<string, number>();
  for (const s of places) for (const k of new Set(s.items.map((r) => marketKey(r.crop, r.crop_label)))) count.set(k, (count.get(k) ?? 0) + 1);
  const crops = [...count].sort((a, b) => Number(growing.has(b[0])) - Number(growing.has(a[0])) || b[1] - a[1]).map(([k]) => k);
  const crop = sp.loai ? marketKey(sp.loai.startsWith("x:") ? "khac" : sp.loai, sp.loai.replace(/^x:/, "")) : null;
  const shown = crop && !crops.includes(crop) ? [crop, ...crops] : crops;

  const hit = (s: (typeof places)[number]) => !q || norm(s.name).includes(norm(q)) || s.items.some((r) => norm(`${r.crop_label} ${r.variety ?? ""}`).includes(norm(q)));
  const found = places
    .filter((s) => (!kind || s.buy_kind === kind) && hit(s))
    .map((s) => ({ s, items: crop ? s.items.filter((r) => marketKey(r.crop, r.crop_label) === crop) : s.items }))
    .filter((r) => !crop || r.items.length > 0);
  const top = (r: (typeof found)[number]) => Math.max(0, ...r.items.map((x) => x.price_max ?? x.price_min ?? 0));
  // Đang xem một loại thì giá cao đứng trước; xem chung thì nơi mua loại mình trồng, rồi gần trước
  if (crop) found.sort((a, b) => top(b) - top(a));
  else found.sort((a, b) => Number(b.items.some((r) => growing.has(marketKey(r.crop, r.crop_label)))) - Number(a.items.some((r) => growing.has(marketKey(r.crop, r.crop_label)))) || Number(b.items.length > 0) - Number(a.items.length > 0));
  const pages = Math.max(1, Math.min(20, Number.parseInt(sp.xem ?? "1", 10) || 1));

  const href = (o: Partial<Search>) => {
    const s = { loai: crop ?? undefined, noi: kind ?? undefined, q: q || undefined, km: km === 50 ? undefined : km == null ? "moi-noi" : String(km), ...o };
    const qs = new URLSearchParams(Object.entries(s).filter((e): e is [string, string] => !!e[1]));
    return `/cho/thu-mua${qs.size ? `?${qs}` : ""}`;
  };
  const chip = (on: boolean) => `chip px-4! whitespace-nowrap ${on ? "bg-brand! text-white!" : ""}`;
  const cropLabel = crop ? marketCropInfo(crop).label.toLowerCase() : null;

  return (
    <div className="flex flex-col gap-4">
      <MarketTop role={p.role} tab="mua" />
      <form action="/cho/thu-mua" className="flex gap-2" role="search">
        {crop && <input type="hidden" name="loai" value={crop} />}
        {kind && <input type="hidden" name="noi" value={kind} />}
        {km !== 50 && <input type="hidden" name="km" value={km == null ? "moi-noi" : km} />}
        <input name="q" defaultValue={q} className="input flex-1" placeholder="Tìm nơi mua hoặc nông sản" aria-label="Tìm nơi thu mua" />
        <button className="btn-soft shrink-0 px-4">Tìm</button>
      </form>

      {shown.length > 0 && (
        <nav className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none]" aria-label="Loại nông sản">
          {shown.map((k) => {
            const info = marketCropInfo(k);
            const on = crop === k;
            return (
              <Link key={k} href={href({ loai: on ? undefined : k })} scroll={false} aria-current={on ? "true" : undefined} data-testid="crop-pick"
                className="flex min-h-24 w-24 shrink-0 flex-col items-center justify-center gap-1 rounded-2xl border border-stone-200 bg-white p-2 text-center leading-tight font-semibold aria-[current=true]:border-2 aria-[current=true]:border-brand aria-[current=true]:bg-mint">
                <CropThumb k={k} icon={info.icon} size="h-11 w-11" text="text-3xl" />
                <span>{info.label}</span>
                {growing.has(k) && <span className="text-sm text-brand">Bạn trồng</span>}
              </Link>
            );
          })}
        </nav>
      )}
      <nav className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none]" aria-label="Loại nơi mua">
        {[null, ...BUY_KINDS].map((k) => <Link key={k?.value ?? "all"} href={href({ noi: k?.value })} scroll={false} aria-current={kind === (k?.value ?? null) ? "true" : undefined} className={chip(kind === (k?.value ?? null))}>{k ? <><Ico e={k.icon} /> {k.label}</> : "Tất cả"}</Link>)}
      </nav>

      <h2 className="text-xl font-bold">{cropLabel ? `Ai mua ${cropLabel}? Giá cao trước` : "Nơi thu mua gần bạn"}</h2>
      {found.length === 0 && (
        <p className="rounded-2xl bg-stone-50 p-4 text-lg" data-testid="places-empty">
          Chưa có nơi nào {km == null ? "" : `trong ${km} cây số `}{cropLabel ? `ghi mua ${cropLabel}` : q ? `khớp với “${q}”` : "ghi thu mua"}.{" "}
          {km != null && <Link href={href({ km: "moi-noi" })} className="font-semibold text-brand underline">Xem mọi nơi</Link>}
        </p>
      )}
      {found.slice(0, pages * PAGE).map(({ s, items }) => (
        <PlaceCard key={s.id} s={s}>
          {items.slice(0, 3).map((r) => (
            <span key={r.id} className="flex flex-wrap items-baseline justify-between gap-x-3 border-t border-stone-200 pt-2">
              <b>{[r.crop_label, r.variety].filter(Boolean).join(" ")}</b>
              <b className="shrink-0 text-right text-lg font-extrabold text-brand-dark">{formatPriceRange(r.price_min, r.price_max).replace(" một ký", "").replace(" đến ", " tới ")}</b>
              <span className="w-full text-stone-600">Cần {needQty(r)}, giá {priceAge(r.price_at)}</span>
            </span>
          ))}
          {items.length === 0 && <span className="text-stone-700">Chưa ghi đang mua gì. Bạn gọi hỏi nhé.</span>}
          {items.length > 3 && <span className="font-semibold text-brand">Và {items.length - 3} loại nữa</span>}
        </PlaceCard>
      ))}
      {found.length > pages * PAGE && <Link href={href({ xem: String(pages + 1) })} scroll={false} className="btn-line">Xem thêm</Link>}

      <nav className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none]" aria-label="Khoảng cách">
        {[...KMS, null].map((k) => <Link key={String(k)} href={href({ km: k === 50 ? undefined : k == null ? "moi-noi" : String(k) })} scroll={false} aria-current={km === k ? "true" : undefined} className={chip(km === k)}>{k == null ? "Mọi nơi" : `${k} cây số`}</Link>)}
      </nav>
      <Link href="/gia" className="btn-line"><Ico e="📈" /> Xem giá chung quanh đây</Link>
      <p className="text-stone-600">Giá tính một ký, do nơi mua tự ghi. Hàng được coi rồi hai bên mới chốt giá.</p>
    </div>
  );
}

export default function PlacesPage({ searchParams }: PageProps<"/cho/thu-mua">) {
  return (
    <>
      <Suspense fallback={<Loading />}>
        <Places searchParams={searchParams as Promise<Search>} />
      </Suspense>
      <AppNav />
    </>
  );
}
