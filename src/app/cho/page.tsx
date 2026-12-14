import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AppNav } from "@/components/app-nav";
import { FilterChips } from "@/components/filter-chips";
import { ListingCard } from "@/components/listing-card";
import { Loading } from "@/components/loading";
import { nextStepFor, todayVN } from "@/lib/constants";
import { formatDistance, rankByProximity } from "@/lib/geo";
import { LISTING_COLUMNS, MARKET_CROPS, type Listing } from "@/lib/market";
import { formatRating } from "@/lib/specialties";
import { getCurrentProfile } from "@/lib/supabase/server";
import { MarketTop } from "./market-top";

type Row = Listing & { owner: { full_name: string | null; rating_avg: number | null; rating_count: number | null; expert: boolean } | null };

/** Chợ: hàng đang bán, gần nhất lên trước, lọc theo loại. */
async function MarketContent({ searchParams }: { searchParams: Promise<{ loai?: string }> }) {
  const { supabase, userId, profile } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  const next = nextStepFor(profile);
  if (next !== "/trang-chu") redirect(next);
  const { loai } = await searchParams;
  const crop = MARKET_CROPS.some((c) => c.value === loai) ? loai! : null;

  let q = supabase
    .from("produce_listings")
    .select(`${LISTING_COLUMNS}, owner:profiles!produce_listings_owner_id_fkey(full_name, rating_avg, rating_count, expert)`)
    .eq("status", "open")
    .neq("owner_id", userId)
    .gte("ready_from", todayVN(-60))
    .order("created_at", { ascending: false })
    .limit(200);
  if (crop) q = q.eq("crop", crop);
  const { data, error } = await q;
  // Gần nhất trước; hàng của Nông dân giỏi trong 30 km được đưa lên đầu
  const near = rankByProximity(profile!, (data ?? []) as unknown as Row[]);
  const boost = (r: (typeof near)[number]) => !!r.item.owner?.expert && r.km != null && r.km <= 30;
  const ranked = [...near.filter(boost), ...near.filter((r) => !boost(r))];

  return (
    <div className="flex flex-col gap-5">
      <MarketTop supabase={supabase} role={profile!.role} lat={profile!.lat} lng={profile!.lng} tab="ban" />
      <FilterChips basePath="/cho" param="loai" active={crop} options={MARKET_CROPS} />
      {error && <p className="text-red-700">Chưa tải được chợ. Bạn kéo xuống để thử lại.</p>}
      {!error && ranked.length === 0 && (
        <p className="rounded-2xl bg-stone-50 p-4 text-lg text-stone-700">
          Chưa có ai đăng bán {crop ? "loại này " : ""}gần bạn. {profile!.role === "buyer" ? "Đăng tin cần mua để bà con báo bạn khi có hàng nhé." : ""}
        </p>
      )}
      <ul className="flex flex-col gap-4">
        {ranked.map(({ item: l, km, sameCommune }) => (
          <li key={l.id}>
            <ListingCard
              l={l}
              distance={formatDistance(km, sameCommune)}
              ownerName={l.owner?.full_name}
              ownerRating={formatRating(l.owner?.rating_avg, l.owner?.rating_count)}
              ownerExpert={!!l.owner?.expert}
            />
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
        <MarketContent searchParams={searchParams as Promise<{ loai?: string }>} />
      </Suspense>
      <AppNav />
    </>
  );
}
