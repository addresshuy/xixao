import { Ico } from "@/components/ico";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AppNav } from "@/components/app-nav";
import { Loading } from "@/components/loading";
import { nextStepFor, todayVN } from "@/lib/constants";
import { DEAL_COLUMNS, dealKg, dealTitle, type Deal } from "@/lib/deal";
import { formatLoad } from "@/lib/haul";
import { packKg, qtyText } from "@/lib/supply-groups";
import { getCurrentProfile } from "@/lib/supabase/server";
import { TripForm, type TripPrefill } from "./trip-form";

/** Tìm xe chở hàng. Bấm từ tin bán (?tin=id) thì điền sẵn hàng, số ký, chỗ lấy, ngày; có đơn đã chốt thì điền chỗ giao.
 * Đại lý bấm từ đơn bán (?don=id) thì điền hàng, số ký, chỗ giao, ngày giao.
 * Nơi mua thuê xe đi lấy hàng (?giao=đơn,đơn) thì gộp các đơn thành một chuyến. */
async function NewTrip({ searchParams }: { searchParams: Promise<{ tin?: string; don?: string; giao?: string; thay?: string }> }) {
  const { supabase, userId, profile } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  const next = nextStepFor(profile);
  if (next !== "/trang-chu") redirect(next);
  const { tin, don, giao, thay } = await searchParams;
  const today = todayVN();
  const p: TripPrefill = {
    listing: null,
    sale: null,
    pickups: [],
    replace: null,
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
        .select("quantity_kg, pickup_date, buyer:profiles!produce_offers_buyer_id_fkey(full_name, commune, receive_place)")
        .eq("listing_id", l.id)
        .eq("status", "accepted")
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      const buyer = (deal?.buyer ?? null) as unknown as { full_name: string | null; commune: string | null; receive_place: string | null } | null;
      const qty = deal ? Number(deal.quantity_kg) : Number(l.quantity_kg);
      Object.assign(p, {
        listing: l.id,
        goods: [l.crop_label, l.variety].filter(Boolean).join(" "),
        quantity: formatLoad(qty) ?? "",
        from: `Ruộng nhà tôi, ${l.commune}`,
        to: buyer ? [buyer.full_name, buyer.receive_place ?? buyer.commune].filter(Boolean).join(", ").slice(0, 120) : "",
        date: [deal?.pickup_date, l.ready_from].find((d) => d && d >= today) ?? today,
      });
      if (l.lat != null && l.lng != null) at = { lat: l.lat, lng: l.lng };
    }
  }
  if (don && /^[0-9a-f-]{36}$/.test(don)) {
    const [{ data: d }, { data: shop }] = await Promise.all([
      supabase.from("shop_sales").select("id, ship_to, ship_on, ship_fee, items:shop_sale_items(name, pack, qty)").eq("id", don).eq("owner_id", userId).is("cancelled_at", null).maybeSingle(),
      supabase.from("shops").select("address").eq("owner_id", userId).maybeSingle(),
    ]);
    if (d) {
      const items = d.items as { name: string; pack: string | null; qty: number }[];
      const kg = items.reduce((t, i) => t + Number(i.qty) * (packKg(i.pack) ?? NaN), 0);
      Object.assign(p, {
        sale: d.id,
        goods: items.map((i) => `${qtyText(Number(i.qty), i.pack)} ${i.name}`).join(", ").slice(0, 80),
        quantity: Number.isFinite(kg) ? (formatLoad(kg) ?? "") : "",
        from: [profile!.full_name, shop?.address ?? profile!.commune].filter(Boolean).join(", "),
        to: d.ship_to ?? "",
        date: d.ship_on && d.ship_on >= today ? d.ship_on : today,
        price: d.ship_fee ? `${Number(d.ship_fee) / 1000} ngàn`.replace(".", ",") : "",
      });
    }
  }
  const offers = (giao ?? "").split(",").filter((x) => /^[0-9a-f-]{36}$/.test(x)).slice(0, 20);
  if (offers.length && profile!.role === "buyer") {
    const { data } = await supabase.from("produce_offers").select(`${DEAL_COLUMNS}, spot:produce_listings(commune, lat, lng)`).eq("buyer_id", userId).eq("status", "accepted").in("id", offers);
    const deals = (data ?? []) as unknown as (Deal & { spot: { commune: string; lat: number | null; lng: number | null } | null })[];
    if (deals.length) {
      // Người có xe nào cũng đọc được tin: chỉ ghi xã, không ghi tên và số của chủ ruộng
      const communes = [...new Set(deals.map((d) => d.spot?.commune ?? d.farmer?.commune).filter(Boolean))];
      const first = deals.map((d) => d.pickup_date).sort()[0];
      const spot = deals.find((d) => d.spot?.lat != null)?.spot;
      if (spot) at = { lat: spot.lat, lng: spot.lng };
      Object.assign(p, {
        pickups: deals.map((d) => d.id),
        replace: thay && /^[0-9a-f-]{36}$/.test(thay) ? thay : null,
        goods: [...new Set(deals.map(dealTitle))].join(", ").slice(0, 80),
        quantity: formatLoad(deals.reduce((t, d) => t + dealKg(d), 0)) ?? "",
        from: `${deals.length > 1 ? `${deals.length} chỗ lấy` : "Ruộng"}${communes.length ? ` ở ${communes.join(", ")}` : ""}`.slice(0, 120),
        to: profile!.receive_place ?? [profile!.full_name, profile!.commune].filter(Boolean).join(", "),
        date: first > today ? first : today,
      });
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
        <NewTrip searchParams={searchParams as Promise<{ tin?: string; don?: string; giao?: string; thay?: string }>} />
      </Suspense>
      <AppNav />
    </div>
  );
}
