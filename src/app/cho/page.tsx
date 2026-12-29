import { Ico } from "@/components/ico";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AppNav } from "@/components/app-nav";
import { CropThumb } from "@/components/crop-thumb";
import { Loading } from "@/components/loading";
import { nextStepFor } from "@/lib/constants";
import { norm } from "@/lib/pests";
import { buyerKm, MARKET_KM, marketCropHref, marketCropInfo, marketKey, readKm } from "@/lib/market-crops";
import { trend, vnd } from "@/lib/prices";
import { getCurrentProfile } from "@/lib/supabase/server";
import { MarketTop } from "./market-top";
import { boardNear, openListings, openRequests, within } from "./near";

type Search = { loai?: string; km?: string; q?: string; theo?: string };

type Card = {
  key: string;
  label: string;
  icon: string;
  price: number | null;
  ask: boolean; // giá là giá chào bán (chưa ai báo / chốt)
  trend: ReturnType<typeof trend>;
  sellers: number;
  buyers: number;
  followed: boolean;
};

/** Chợ: mỗi nông sản 1 thẻ (giá TB 7 ngày, lên/xuống so tuần trước, số tin bán, số người cần mua). */
async function MarketContent({ searchParams }: { searchParams: Promise<Search> }) {
  const { supabase, userId, profile } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  const next = nextStepFor(profile);
  if (next !== "/trang-chu") redirect(next);
  const sp = await searchParams;
  // Đường dẫn cũ /cho?loai=lua → trang của loại đó
  if (sp.loai) redirect(marketCropHref(sp.loai));

  const p = profile!;
  const buyer = p.role === "buyer";
  const follows = new Set((p.buy_crops ?? []) as string[]);
  const km = readKm(sp.km, buyer ? buyerKm(p.buy_radius_km) : 30);
  const kms = [...new Set([...MARKET_KM, ...(buyer ? [buyerKm(p.buy_radius_km)] : [])])].sort((a, b) => a - b);
  const onlyFollowed = buyer && sp.theo === "1" && follows.size > 0;
  const q = (sp.q ?? "").trim().slice(0, 40);

  const [{ rows: listings, error }, { rows: requests }, board] = await Promise.all([
    openListings(supabase, userId),
    openRequests(supabase, userId),
    boardNear(supabase, p, km),
  ]);

  const cards = new Map<string, Card>();
  const card = (key: string) => {
    let c = cards.get(key);
    if (!c) {
      const info = marketCropInfo(key);
      c = { key, label: info.label, icon: info.icon, price: null, ask: false, trend: null, sellers: 0, buyers: 0, followed: follows.has(key) };
      cards.set(key, c);
    }
    return c;
  };
  for (const { item } of within(p, listings, km)) card(marketKey(item.crop, item.crop_label)).sellers++;
  for (const { item } of within(p, requests, km)) card(marketKey(item.crop, item.crop_label)).buyers++;
  for (const r of board) {
    if (r.crop === "khac") continue; // giá chào bán của "Loại khác" gộp chung, không biết loại nào
    if (r.median == null && r.ask_median == null) continue;
    const c = card(r.crop);
    c.price = r.median ?? r.ask_median;
    c.ask = r.median == null;
    c.trend = trend(r.median, r.prev_median);
  }
  for (const f of follows) if (f !== "khac") card(f);

  let list = [...cards.values()];
  if (onlyFollowed) list = list.filter((c) => c.followed);
  if (q) list = list.filter((c) => norm(c.label).includes(norm(q)));
  list.sort(
    (a, b) =>
      Number(b.followed) - Number(a.followed) ||
      b.sellers - a.sellers ||
      b.buyers - a.buyers ||
      Number(b.price != null) - Number(a.price != null) ||
      a.label.localeCompare(b.label, "vi"),
  );

  const kmParam = (k: number | null) => (k == null ? "moi-noi" : String(k));
  const href = (o: Partial<Search>) => {
    const s = { km: kmParam(km), theo: onlyFollowed ? "1" : undefined, q: q || undefined, ...o };
    const qs = Object.entries(s).filter(([, v]) => v).map(([k, v]) => `${k}=${encodeURIComponent(v!)}`).join("&");
    return `/cho${qs ? `?${qs}` : ""}`;
  };
  const chip = (on: boolean) => `chip ${on ? "bg-brand! text-white!" : ""}`;

  return (
    <div className="flex flex-col gap-4">
      <MarketTop role={p.role} tab="ban" />

      <form action="/cho" className="flex gap-2" role="search">
        <input type="hidden" name="km" value={kmParam(km)} />
        {onlyFollowed && <input type="hidden" name="theo" value="1" />}
        <input name="q" defaultValue={q} className="input flex-1" placeholder="Tìm xoài, lúa, sầu riêng…" aria-label="Tìm nông sản" />
        <button className="btn-soft shrink-0 px-4">Tìm</button>
      </form>

      <nav className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none]" aria-label="Lọc">
        {buyer && follows.size > 0 && (
          <Link href={href({ theo: onlyFollowed ? undefined : "1" })} scroll={false} aria-current={onlyFollowed ? "true" : undefined} className={chip(onlyFollowed)}>
            <span className="whitespace-nowrap"><Ico e="⭐" /> Hàng tôi theo dõi</span>
          </Link>
        )}
        {[...kms, null].map((k) => (
          <Link key={String(k)} href={href({ km: kmParam(k) })} scroll={false} aria-current={km === k ? "true" : undefined} className={chip(km === k)}>
            <span className="whitespace-nowrap">{k == null ? <><Ico e="🗺" /> Mọi nơi</> : <><Ico e="📍" /> {k} cây số</>}</span>
          </Link>
        ))}
      </nav>

      <p className="text-stone-600">Giá trung bình 7 ngày {km == null ? "cả nước" : `quanh ${km} cây số`}, so với tuần trước.</p>

      {error && <p className="text-red-700">Chưa tải được chợ. Bạn kéo xuống để thử lại.</p>}
      {!error && list.length === 0 && (
        <p className="rounded-2xl bg-stone-50 p-4 text-lg text-stone-700">
          {q ? `Chưa có “${q}” ${km == null ? "" : "quanh đây"}.` : "Chưa có tin bán hay giá nào quanh đây."}{" "}
          {km != null && <Link href={href({ km: "moi-noi" })} className="font-semibold text-brand underline">Xem mọi nơi</Link>}
        </p>
      )}

      <ul className="flex flex-col gap-3" data-testid="crop-cards">
        {list.map((c) => (
          <li key={c.key}>
            <Link href={marketCropHref(c.key, { km: kmParam(km) })} className="card flex items-center gap-3" data-testid="crop-card">
              <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-mint">
                <CropThumb k={c.key} icon={c.icon} size="h-14 w-14" text="text-4xl" />
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-lg font-bold">
                  {c.followed && <span aria-label="Đang theo dõi"><Ico e="⭐" /> </span>}
                  {c.label}
                </span>
                {c.price != null ? (
                  <span className="flex flex-wrap items-baseline gap-x-2">
                    <span className="text-xl font-extrabold text-brand">{vnd(c.price)}</span>
                    <span className="text-stone-600"> một ký{c.ask ? " chào bán" : ""}</span>
                    {c.trend && (
                      <span className={`font-bold ${c.trend.dir === "up" ? "text-green-800" : c.trend.dir === "down" ? "text-red-800" : "text-stone-700"}`}>
                        {c.trend.dir === "up" ? `▲ ${c.trend.pct}%` : c.trend.dir === "down" ? `▼ ${-c.trend.pct}%` : "Đứng giá"}
                      </span>
                    )}
                  </span>
                ) : (
                  <span className="text-stone-600">Chưa có giá tuần này</span>
                )}
                <span className="text-stone-700">
                  {[c.sellers ? `${c.sellers} tin đang bán` : null, c.buyers ? `${c.buyers} người cần mua` : null].filter(Boolean).join(", ")}
                </span>
              </span>
              <span className="shrink-0 text-2xl text-stone-400" aria-hidden>›</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function MarketPage({ searchParams }: PageProps<"/cho">) {
  return (
    <>
      <Suspense fallback={<Loading />}>
        <MarketContent searchParams={searchParams as Promise<Search>} />
      </Suspense>
      <AppNav />
    </>
  );
}
