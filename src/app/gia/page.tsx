import { Ico, Txt } from "@/components/ico";
import { CropThumb } from "@/components/crop-thumb";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AppNav } from "@/components/app-nav";
import { Loading } from "@/components/loading";
import { nextStepFor } from "@/lib/constants";
import { timeAgo } from "@/lib/feed";
import { loadBoard } from "@/lib/price-board";
import { PRICE_CROPS, PRICE_DAYS, PRICE_KM, priceCrop, priceHref, sourceNote, trend, vnd, vnd100 } from "@/lib/prices";
import { getCurrentProfile } from "@/lib/supabase/server";

type Search = { xa?: string };

/** Bảng giá nông sản tham khảo: mỗi loại 1 thẻ, gần tôi (30 km) hoặc cả nước. */
async function BoardContent({ searchParams }: { searchParams: Promise<Search> }) {
  const { supabase, userId, profile } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  const next = nextStepFor(profile);
  if (next !== "/trang-chu") redirect(next);
  const all = (await searchParams).xa === "tat-ca";
  const rows = (await loadBoard(supabase, profile, all)).filter((r) => priceCrop(r.crop));
  const canReport = profile!.role === "farmer" || profile!.role === "buyer";
  const missing = PRICE_CROPS.filter((c) => !rows.some((r) => r.crop === c.value));
  const scope = (on: boolean, to: string, text: string) => (
    <Link href={to} scroll={false} aria-current={on ? "true" : undefined} className={`flex-1 rounded-xl py-2 text-center ${on ? "bg-white text-brand border border-stone-200" : "text-stone-600"}`}>
      <Txt t={text} />
    </Link>
  );

  return (
    <div className="flex flex-col gap-4">
      {canReport && (
        <Link href="/gia/bao" className="flex min-h-16 items-center justify-center gap-2 rounded-2xl bg-brand px-3 text-lg font-bold text-white">
          <Ico e="📣" /> Báo giá hôm nay ở chỗ tôi
        </Link>
      )}
      <div className="flex rounded-2xl bg-stone-100 p-1 font-semibold" role="group" aria-label="Phạm vi">
        {scope(!all, "/gia", `📍 Gần tôi (${PRICE_KM} cây số)`)}
        {scope(all, "/gia?xa=tat-ca", "🗺️ Cả nước")}
      </div>
      {rows.length === 0 && (
        <div className="rounded-2xl bg-stone-50 p-4 text-lg text-stone-700">
          <p>Chưa có ai báo giá {all ? "" : "gần bạn "}trong {PRICE_DAYS} ngày qua.</p>
          {canReport && <p className="mt-1">Bạn báo giá thương lái mua ở chỗ mình để bà con cùng xem nhé.</p>}
          {!all && <Link href="/gia?xa=tat-ca" className="mt-2 inline-block font-semibold text-brand underline">Xem giá cả nước</Link>}
        </div>
      )}
      <ul className="flex flex-col gap-3" data-testid="price-board">
        {rows.map((r) => {
          const c = priceCrop(r.crop)!;
          const t = trend(r.median, r.prev_median);
          return (
            <li key={r.crop}>
              <Link href={`${priceHref(r.crop)}${all ? "?xa=tat-ca" : ""}`} className="flex items-center gap-3 rounded-2xl border border-stone-200 bg-white p-4">
                <CropThumb k={c.value} icon={c.icon} size="h-14 w-14" text="text-4xl" />
                <div className="min-w-0 flex-1">
                  <p className="text-lg font-bold">{c.label}</p>
                  {r.median != null ? (
                    <>
                      <p className="text-2xl font-extrabold text-brand">
                        {vnd(r.median)}<span className="text-base font-semibold text-stone-600"> một ký</span>
                      </p>
                      {r.low != null && r.high != null && r.high > r.low && (
                        <p className="text-stone-700">Từ {vnd100(r.low)} đến {vnd100(r.high)}</p>
                      )}
                      <p className="text-sm text-stone-600">
                        {sourceNote(r)}
                        {r.last_at ? `, ${timeAgo(r.last_at).toLowerCase()}` : ""}
                      </p>
                    </>
                  ) : (
                    <>
                      <p className="text-2xl font-extrabold text-stone-800">
                        {vnd(r.ask_median!)}<span className="text-base font-semibold text-stone-600"> một ký</span>
                      </p>
                      <p className="text-sm text-stone-600">Chỉ có giá chào bán, {r.ask_n} tin</p>
                    </>
                  )}
                </div>
                {t && (
                  <span className={`shrink-0 rounded-full px-3 py-1 text-sm font-bold ${t.dir === "up" ? "bg-green-100 text-green-800" : t.dir === "down" ? "bg-red-100 text-red-800" : "bg-stone-100 text-stone-700"}`}>
                    {t.text}
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
      {missing.length > 0 && rows.length > 0 && (
        <p className="text-stone-600">Chưa có giá: {missing.map((c) => `${c.icon} ${c.label}`).join(", ")}.</p>
      )}
      <p className="rounded-2xl bg-amber-50 p-3 text-stone-700">
        ℹ️ Giá do bà con, thương lái báo và giá chốt trên chợ Xì Xào trong {PRICE_DAYS} ngày qua, chỉ để tham khảo. Giá thật còn tuỳ giống, chất lượng và thương lượng.
      </p>
    </div>
  );
}

export default function PricePage({ searchParams }: PageProps<"/gia">) {
  return (
    <div className="flex flex-col gap-4 pt-4">
      <div>
        <h1 className="text-3xl font-bold text-brand"><Ico e="💹" /> Giá nông sản</h1>
        <p className="text-stone-600">Giá thương lái mua tại ruộng, vườn quanh bạn.</p>
      </div>
      <Suspense fallback={<Loading />}>
        <BoardContent searchParams={searchParams as Promise<Search>} />
      </Suspense>
      <AppNav />
    </div>
  );
}
