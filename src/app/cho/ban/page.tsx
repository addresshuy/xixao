import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AppNav } from "@/components/app-nav";
import { Loading } from "@/components/loading";
import { todayVN } from "@/lib/constants";
import { findCrop } from "@/lib/crops";
import { loadBoard } from "@/lib/price-board";
import { refOf, vnd } from "@/lib/prices";
import { readVariety } from "@/lib/variety";
import { getCurrentProfile } from "@/lib/supabase/server";
import { ListingForm, type ListingPrefill } from "./listing-form";
import { loadForPerson } from "@/lib/help";

/** Đăng bán nông sản. Bấm từ thửa ruộng (?thua=id) thì điền sẵn loại, giống, sản lượng, giá, ngày thu hoạch. */
async function NewListingContent({ searchParams }: { searchParams: Promise<{ thua?: string; cho?: string }> }) {
  const { supabase, userId, profile } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  const { thua, cho } = await searchParams;
  // Đăng bán giùm cô chú (?cho=id)
  const helped = await loadForPerson(supabase, cho);
  if (profile?.role !== "farmer" && !helped) redirect("/cho");
  const today = todayVN();

  const p: ListingPrefill = {
    plotId: null,
    plotName: null,
    crop: null,
    cropOther: null,
    variety: null,
    qtyKg: null,
    price: null,
    readyFrom: today,
    commune: helped?.commune ?? profile.commune ?? "",
    lat: helped?.lat ?? profile.lat,
    lng: helped?.lng ?? profile.lng,
    quality: [],
  };
  if (!helped && thua && /^[0-9a-f-]{36}$/.test(thua)) {
    const { data: plot } = await supabase
      .from("plots")
      .select("id, name, crop, crop_name, harvest_date, expected_kg, price_per_kg, variety, lat, lng")
      .eq("id", thua)
      .eq("owner_id", userId)
      .maybeSingle();
    if (plot && (findCrop(plot.crop) || (plot.crop === "khac" && plot.crop_name))) {
      Object.assign(p, {
        plotId: plot.id,
        plotName: plot.name,
        crop: plot.crop,
        cropOther: plot.crop === "khac" ? plot.crop_name : null,
        variety: readVariety(plot.variety)?.name ?? null,
        qtyKg: plot.expected_kg != null ? Number(plot.expected_kg) : null,
        price: plot.price_per_kg,
        readyFrom: plot.harvest_date > today ? plot.harvest_date : today,
      });
      if (plot.lat != null && plot.lng != null) Object.assign(p, { lat: plot.lat, lng: plot.lng });
    }
  }
  // Nhớ chất lượng đã chọn ở tin trước
  const { data: last } = await supabase
    .from("produce_listings")
    .select("quality")
    .eq("owner_id", userId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (last) p.quality = last.quality as string[];
  // Giá tham khảo quanh đây cho từng loại
  const board = await loadBoard(supabase, profile);
  const refs: Record<string, string> = {};
  for (const r of board) {
    const ref = refOf(board, r.crop);
    if (ref) refs[r.crop] = `${vnd(ref.price)}/ký (${ref.note})`;
  }

  return (
    <div className="flex flex-col gap-6 pt-4">
      <div>
        <Link href="/cho" className="back text-brand underline">← Chợ</Link>
        <h1 className="mt-2 text-3xl font-extrabold text-brand">Đăng bán nông sản</h1>
        {p.plotName && <p className="mt-1 text-stone-600">Từ thửa: <b>{p.plotName}</b></p>}
      </div>
      <ListingForm p={p} today={today} refs={refs} forPerson={helped ? { id: helped.id, name: helped.full_name, phone: helped.phone } : null} />
    </div>
  );
}

export default function NewListingPage({ searchParams }: PageProps<"/cho/ban">) {
  return (
    <>
      <Suspense fallback={<Loading />}>
        <NewListingContent searchParams={searchParams as Promise<{ thua?: string }>} />
      </Suspense>
      <AppNav />
    </>
  );
}
