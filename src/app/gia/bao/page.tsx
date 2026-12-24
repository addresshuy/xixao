import { Ico } from "@/components/ico";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Loading } from "@/components/loading";
import { nextStepFor } from "@/lib/constants";
import { loadBoard, loadCustomCrops } from "@/lib/price-board";
import { COMMON_PRICE_CROPS, cropFromParam, findPriceCropByName, PRICE_CATALOG, priceCrop, trend, vnd, vnd100, type PriceCrop } from "@/lib/prices";
import { getCurrentProfile } from "@/lib/supabase/server";
import { ReportForm, type PriceItem } from "./report-form";

async function ReportContent({ searchParams }: { searchParams: Promise<{ cay?: string }> }) {
  const { supabase, userId, profile } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  const next = nextStepFor(profile);
  if (next !== "/trang-chu") redirect(next);
  if (profile!.role !== "farmer" && profile!.role !== "buyer") redirect("/gia");
  const { cay } = await searchParams;
  const [board, day, customs, { data: mine }, { data: plots }] = await Promise.all([
    loadBoard(supabase, profile),
    // 24 giờ qua so với 24 giờ trước đó: tăng / giảm so với hôm qua
    loadBoard(supabase, profile, false, 1),
    loadCustomCrops(supabase),
    // Giống đã báo lần trước để điền sẵn
    supabase.from("price_reports").select("crop, variety").eq("author_id", userId).not("variety", "is", null).order("created_at", { ascending: false }).limit(30),
    supabase.from("plots").select("crop, crop_name").eq("owner_id", userId).eq("status", "growing"),
  ]);
  const lastVariety: Record<string, string> = {};
  for (const m of mine ?? []) lastVariety[m.crop] ??= m.variety;
  // Thửa đang trồng (cả cây tự thêm có tên trùng danh sách) lên đầu
  const grown = [
    ...new Set(
      (plots ?? [])
        .map((p) => (p.crop === "khac" ? findPriceCropByName(p.crop_name ?? "", customs)?.value : p.crop))
        .filter((k): k is string => !!k && !!priceCrop(k)),
    ),
  ];
  const item = (c: PriceCrop): PriceItem => {
    const r = board.find((x) => x.crop === c.value);
    const d = day.find((x) => x.crop === c.value);
    const ref = r?.median != null ? (r.low != null && r.high != null && r.high > r.low ? `${vnd100(r.low)} – ${vnd100(r.high)}` : vnd(r.median)) : null;
    const t = trend(d?.median ?? null, d?.prev_median ?? null);
    return { value: c.value, icon: c.icon, label: c.label, ref, price: d?.median ?? r?.median ?? null, today: d?.median != null, dir: t?.dir ?? null, pct: t?.pct ?? 0 };
  };
  const want = cay ? cropFromParam(cay) : null;
  const preset = want && priceCrop(want) ? want : grown.length === 1 ? grown[0] : null;
  // 6 ô thông dụng: loại đang chọn, cây đang trồng, loại bà con quanh đây hay báo, rồi loại thường ngày
  const keys = [...new Set([...(preset ? [preset] : []), ...grown, ...board.map((r) => r.crop), ...COMMON_PRICE_CROPS])].filter((k) => priceCrop(k)).slice(0, 6);
  const all = [...PRICE_CATALOG, ...customs.filter((c) => !PRICE_CATALOG.some((x) => x.value === c.value))];
  const top = keys.map((k) => item(priceCrop(k)!));
  const others = all.filter((c) => !keys.includes(c.value)).map((c) => ({ ...item(c), aka: (c as { aka?: string[] }).aka ?? [] }));
  return <ReportForm top={top} others={others} preset={preset} lastVariety={lastVariety} />;
}

export default function ReportPage({ searchParams }: PageProps<"/gia/bao">) {
  return (
    <div className="flex flex-col gap-4 pt-4">
      <div>
        <Link href="/gia" className="back"><Ico e="←" /> Giá nông sản</Link>
        <h1 className="mt-2 text-3xl font-bold text-brand"><Ico e="📣" /> Báo giá hôm nay</h1>
        <p className="text-stone-600">Thương lái mua ở chỗ bạn giá bao nhiêu? Báo để bà con khỏi bị ép giá.</p>
      </div>
      <Suspense fallback={<Loading />}>
        <ReportContent searchParams={searchParams as Promise<{ cay?: string }>} />
      </Suspense>
    </div>
  );
}
