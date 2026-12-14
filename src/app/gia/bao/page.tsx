import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Loading } from "@/components/loading";
import { nextStepFor } from "@/lib/constants";
import { loadBoard } from "@/lib/price-board";
import { PRICE_CROPS, priceCrop, vnd } from "@/lib/prices";
import { getCurrentProfile } from "@/lib/supabase/server";
import { ReportForm } from "./report-form";

async function ReportContent({ searchParams }: { searchParams: Promise<{ cay?: string }> }) {
  const { supabase, userId, profile } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  const next = nextStepFor(profile);
  if (next !== "/trang-chu") redirect(next);
  if (profile!.role !== "farmer" && profile!.role !== "buyer") redirect("/gia");
  const { cay } = await searchParams;
  const board = await loadBoard(supabase, profile);
  // Giống đã báo lần trước để điền sẵn
  const { data: mine } = await supabase.from("price_reports").select("crop, variety").eq("author_id", userId).not("variety", "is", null).order("created_at", { ascending: false }).limit(30);
  const lastVariety: Record<string, string> = {};
  for (const m of mine ?? []) lastVariety[m.crop] ??= m.variety;
  // Thửa đang trồng: lên đầu danh sách
  const { data: plots } = await supabase.from("plots").select("crop").eq("owner_id", userId).eq("status", "growing");
  const grown = new Set((plots ?? []).map((p) => p.crop));
  const crops = [...PRICE_CROPS]
    .sort((a, b) => Number(grown.has(b.value)) - Number(grown.has(a.value)))
    .map((c) => {
      const r = board.find((x) => x.crop === c.value);
      const ref = r?.median != null ? (r.low != null && r.high != null && r.high > r.low ? `${vnd(r.low)} – ${vnd(r.high)}` : vnd(r.median)) : null;
      return { ...c, ref };
    });
  const preset = cay && priceCrop(cay) ? cay : grown.size === 1 ? [...grown][0] : null;
  return <ReportForm crops={crops} preset={preset} lastVariety={lastVariety} />;
}

export default function ReportPage({ searchParams }: PageProps<"/gia/bao">) {
  return (
    <div className="flex flex-col gap-4 pt-4">
      <div>
        <Link href="/gia" className="text-green-800 underline">← Giá nông sản</Link>
        <h1 className="mt-2 text-3xl font-bold text-brand">📣 Báo giá hôm nay</h1>
        <p className="text-stone-600">Thương lái mua ở chỗ bạn giá bao nhiêu? Báo để bà con khỏi bị ép giá.</p>
      </div>
      <Suspense fallback={<Loading />}>
        <ReportContent searchParams={searchParams as Promise<{ cay?: string }>} />
      </Suspense>
    </div>
  );
}
