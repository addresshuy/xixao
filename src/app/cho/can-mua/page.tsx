import { Ico } from "@/components/ico";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AppNav } from "@/components/app-nav";
import { FilterChips } from "@/components/filter-chips";
import { RequestCard } from "@/components/listing-card";
import { Loading } from "@/components/loading";
import { nextStepFor } from "@/lib/constants";
import { formatDistance, rankByProximity } from "@/lib/geo";
import { MARKET_CROPS, missingQuality, REQUEST_COLUMNS, type BuyRequest } from "@/lib/market";
import { formatRating } from "@/lib/specialties";
import { getCurrentProfile } from "@/lib/supabase/server";
import { MarketTop } from "../market-top";

/** "Cây khác" so theo tên cây, không dấu hoa thường. */
const cropKey = (crop: string, name: string | null) => (crop === "khac" ? `khac:${(name ?? "").trim().toLowerCase()}` : crop);

type Row = BuyRequest & { buyer: { full_name: string | null; rating_avg: number | null; rating_count: number | null } | null };

/** Tin cần mua của thương lái. Chủ ruộng thấy loại mình đang trồng lên trước. */
async function RequestsContent({ searchParams }: { searchParams: Promise<{ loai?: string }> }) {
  const { supabase, userId, profile } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  const next = nextStepFor(profile);
  if (next !== "/trang-chu") redirect(next);
  const { loai } = await searchParams;
  const crop = MARKET_CROPS.some((c) => c.value === loai) ? loai! : null;

  let q = supabase
    .from("buy_requests")
    .select(`${REQUEST_COLUMNS}, buyer:profiles!buy_requests_buyer_id_fkey(full_name, rating_avg, rating_count)`)
    .eq("status", "open")
    .neq("buyer_id", userId)
    .order("created_at", { ascending: false })
    .limit(200);
  if (crop) q = q.eq("crop", crop);
  const { data, error } = await q;
  const rows = (data ?? []) as unknown as Row[];

  // Chủ ruộng: loại đang trồng lên trước; đánh dấu yêu cầu chất lượng mình chưa có (theo tin bán gần nhất)
  let growing = new Set<string>();
  let hasQuality: string[] | null = null;
  if (profile!.role === "farmer") {
    const [{ data: plots }, { data: last }] = await Promise.all([
      supabase.from("plots").select("crop, crop_name").eq("owner_id", userId).eq("status", "growing"),
      supabase.from("produce_listings").select("quality").eq("owner_id", userId).order("created_at", { ascending: false }).limit(1).maybeSingle(),
    ]);
    growing = new Set((plots ?? []).map((p) => cropKey(p.crop as string, p.crop_name as string | null)));
    hasQuality = (last?.quality as string[] | undefined) ?? null;
  }
  const isGrowing = (r: { crop: string; crop_label: string }) => growing.has(cropKey(r.crop, r.crop_label));
  const ranked = rankByProximity(profile!, rows).sort(
    (a, b) => Number(isGrowing(b.item)) - Number(isGrowing(a.item)),
  );

  return (
    <div className="flex flex-col gap-5">
      <MarketTop supabase={supabase} role={profile!.role} lat={profile!.lat} lng={profile!.lng} tab="mua" />
      <FilterChips basePath="/cho/can-mua" param="loai" active={crop} options={MARKET_CROPS} />
      {error && <p className="text-red-700">Chưa tải được. Bạn kéo xuống để thử lại.</p>}
      {!error && ranked.length === 0 && (
        <p className="rounded-2xl bg-stone-50 p-4 text-lg text-stone-700">Chưa có thương lái nào đăng cần mua {crop ? "loại này" : ""} gần đây.</p>
      )}
      <ul className="flex flex-col gap-4">
        {ranked.map(({ item: r, km, sameCommune }) => (
          <li key={r.id}>
            {isGrowing(r) && <p className="mb-1 font-semibold text-brand"><Ico e="🌱" /> Bạn đang trồng loại này</p>}
            <RequestCard
              r={r}
              distance={formatDistance(km, sameCommune)}
              buyerName={r.buyer?.full_name}
              buyerRating={formatRating(r.buyer?.rating_avg, r.buyer?.rating_count)}
              missing={hasQuality ? missingQuality(r.quality_req, hasQuality) : []}
            />
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function RequestsPage({ searchParams }: PageProps<"/cho/can-mua">) {
  return (
    <>
      <Suspense fallback={<Loading />}>
        <RequestsContent searchParams={searchParams as Promise<{ loai?: string }>} />
      </Suspense>
      <AppNav />
    </>
  );
}
