import { Ico } from "@/components/ico";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AppNav } from "@/components/app-nav";
import { Loading } from "@/components/loading";
import { nextStepFor, todayVN } from "@/lib/constants";
import { formatLoad } from "@/lib/haul";
import { getCurrentProfile } from "@/lib/supabase/server";
import { TripForm, type TripPrefill } from "./trip-form";

/** Tìm xe chở hàng. Bấm từ tin bán (?tin=id) thì điền sẵn hàng, số ký, chỗ lấy, ngày; có đơn đã chốt thì điền chỗ giao. */
async function NewTrip({ searchParams }: { searchParams: Promise<{ tin?: string }> }) {
  const { supabase, userId, profile } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  const next = nextStepFor(profile);
  if (next !== "/trang-chu") redirect(next);
  const { tin } = await searchParams;
  const today = todayVN();
  const p: TripPrefill = {
    listing: null,
    goods: "",
    quantity: "",
    from: profile!.commune ? `Nhà tôi, ${profile!.commune}` : "",
    to: "",
    date: today,
    hint: null,
  };
  let at = { lat: profile!.lat as number | null, lng: profile!.lng as number | null };
  if (tin && /^[0-9a-f-]{36}$/.test(tin)) {
    const { data: l } = await supabase
      .from("produce_listings")
      .select("id, crop_label, variety, quantity_kg, ready_from, commune, lat, lng")
      .eq("id", tin)
      .eq("owner_id", userId)
      .maybeSingle();
    if (l) {
      const { data: deal } = await supabase
        .from("produce_offers")
        .select("quantity_kg, pickup_date, buyer:profiles!produce_offers_buyer_id_fkey(full_name, commune)")
        .eq("listing_id", l.id)
        .eq("status", "accepted")
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      const buyer = (deal?.buyer ?? null) as unknown as { full_name: string | null; commune: string | null } | null;
      const qty = deal ? Number(deal.quantity_kg) : Number(l.quantity_kg);
      Object.assign(p, {
        listing: l.id,
        goods: [l.crop_label, l.variety].filter(Boolean).join(" "),
        quantity: formatLoad(qty) ?? "",
        from: `Ruộng nhà tôi, ${l.commune}`,
        to: buyer ? [buyer.full_name, buyer.commune].filter(Boolean).join(", ") : "",
        date: [deal?.pickup_date, l.ready_from].find((d) => d && d >= today) ?? today,
      });
      if (l.lat != null && l.lng != null) at = { lat: l.lat, lng: l.lng };
    }
  }
  if (at.lat != null && at.lng != null) {
    const { data } = await supabase.rpc("haul_price_hint", { p_lat: at.lat, p_lng: at.lng });
    p.hint = data as TripPrefill["hint"];
  }
  return <TripForm p={p} today={today} />;
}

export default function NewTripPage({ searchParams }: PageProps<"/xe-cho/dang">) {
  return (
    <div className="flex flex-col gap-4 pt-4">
      <Link href="/xe-cho" className="back"><Ico e="←" /> Xe chở hàng</Link>
      <div>
        <h1 className="text-2xl font-extrabold text-brand"><Ico e="🚚" /> Tìm xe chở hàng</h1>
        <p className="text-stone-600">Người có xe quanh đây thấy chuyến, gọi hoặc bấm nhận. Bạn chọn xe ưng ý.</p>
      </div>
      <Suspense fallback={<Loading />}>
        <NewTrip searchParams={searchParams as Promise<{ tin?: string }>} />
      </Suspense>
      <AppNav />
    </div>
  );
}
