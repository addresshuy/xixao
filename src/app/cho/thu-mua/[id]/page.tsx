import { Ico } from "@/components/ico";
import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AppNav } from "@/components/app-nav";
import { ContactButtons } from "@/components/contact-buttons";
import { CropThumb } from "@/components/crop-thumb";
import { Loading } from "@/components/loading";
import { ReportButton } from "@/components/report-button";
import { TradeReviews } from "@/components/trade-reviews";
import { loadBuyPlaces } from "@/lib/buy-places";
import { nextStepFor } from "@/lib/constants";
import { buyerHasTruck } from "@/lib/deal";
import { cropIcon, formatPriceRange, PAY_TERMS, qualityLabel } from "@/lib/market";
import { marketKey } from "@/lib/market-crops";
import { buyKind, buysHow, needQty } from "@/lib/retail";
import { loadReviews } from "@/lib/reviews";
import { getCurrentProfile } from "@/lib/supabase/server";
import { daysOld, OLD_PRICE_DAYS, priceAge } from "@/lib/supplies";

/** Trang của một nơi thu mua: là ai, nhận hàng ở đâu, bảng giá đang mua, bà con đánh giá. */
async function PlacePage({ params }: { params: Promise<{ id: string }> }) {
  const { supabase, userId, profile } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  const next = nextStepFor(profile);
  if (next !== "/trang-chu") redirect(next);
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const own = id === userId;
  const [[s], reviews, { data: offers }] = await Promise.all([
    loadBuyPlaces(supabase, profile!, { ids: [id] }),
    loadReviews(supabase, id, "mua"),
    supabase.from("produce_offers").select("id, request_id").eq("buyer_id", id).eq("from_id", userId).eq("status", "pending"),
  ]);
  if (!s) {
    if (own) redirect("/thu-mua");
    notFound();
  }
  const k = buyKind(s.buy_kind)!;
  const sent = new Map((offers ?? []).map((o) => [o.request_id as string, o.id as string]));
  const pay = s.pay_terms.map((v) => PAY_TERMS.find((x) => x.value === v)?.label).filter(Boolean).join(", ");

  return (
    <div className="flex flex-col gap-4 pt-4">
      <Link href={own ? "/thu-mua" : "/cho/thu-mua"} className="back"><Ico e="←" /> {own ? "Quầy thu mua của tôi" : "Nơi thu mua"}</Link>
      <header className="flex flex-col gap-1.5">
        <span className="flex flex-wrap gap-1.5"><span className="tag"><Ico e={k.icon} /> {k.label}</span><span className="tag">{buysHow(s.buy_kind, s.buy_market)}</span></span>
        <h1 className="text-3xl leading-tight font-extrabold text-brand">{s.name}</h1>
        <p><Ico e="📍" /> {[s.receive_place, s.commune, own || !s.distance ? null : `cách ${s.distance.toLowerCase()}`].filter(Boolean).join(", ")}</p>
        {s.receive_hours && <p><Ico e="🕘" /> Nhận hàng {s.receive_hours}</p>}
        <p><Ico e="🚚" /> {buyerHasTruck(s) ? "Có xe tới ruộng lấy" : "Chưa có xe, bạn chở tới"}</p>
        {pay && <p><Ico e="💵" /> {pay}</p>}
        {s.license_no && <p>Giấy phép, mã số thuế: {s.license_no}</p>}
        {s.bio && <p className="whitespace-pre-line text-stone-700">{s.bio}</p>}
      </header>
      {!own && <ContactButtons toId={s.id} phone={s.phone} />}

      <h2 className="text-xl font-bold">Đang mua</h2>
      {s.items.length === 0 && <p className="rounded-2xl bg-stone-50 p-4 text-lg">{own ? "Bạn chưa ghi đang mua gì." : "Nơi này chưa ghi đang mua gì. Bạn gọi hỏi nhé."}</p>}
      <ul className="flex flex-col gap-3">
        {s.items.map((r) => (
          <li key={r.id} className="card flex flex-col gap-3" data-testid="place-item">
            <div className="flex items-center gap-3">
              <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-mint" aria-hidden><CropThumb k={marketKey(r.crop, r.crop_label)} icon={cropIcon(r.crop)} size="h-14 w-14" text="text-4xl" /></span>
              <span className="min-w-0 flex-1">
                <b className="block text-lg leading-tight">{[r.crop_label, r.variety].filter(Boolean).join(" ")}</b>
                <b className="block text-xl font-extrabold text-brand-dark">{formatPriceRange(r.price_min, r.price_max).replace(" đến ", " tới ")}</b>
                <span className={daysOld(r.price_at) >= OLD_PRICE_DAYS ? "font-semibold text-amber-800" : "text-stone-600"}>Giá {priceAge(r.price_at)}{daysOld(r.price_at) >= OLD_PRICE_DAYS ? ", nên hỏi lại" : ""}</span>
              </span>
            </div>
            <p><Ico e="⚖" /> Cần {needQty(r)}</p>
            {r.quality_req.length > 0 && <p className="flex flex-wrap gap-1.5">{r.quality_req.map((x) => <span key={x} className="tag">{qualityLabel(x)}</span>)}</p>}
            {r.quality_note && <p className="text-stone-700"><Ico e="📏" /> {r.quality_note}</p>}
            {!own && (sent.has(r.id)
              ? <Link href={`/cho/chao/${sent.get(r.id)}`} className="btn-soft">Bạn đã chào hàng, xem lại</Link>
              : <Link href={`/cho/can-mua/${r.id}`} className={profile!.role === "farmer" ? "btn-primary" : "btn-line"}>{profile!.role === "farmer" ? <><Ico e="🧺" /> Chào hàng của tôi</> : "Xem kỹ hơn"}</Link>)}
          </li>
        ))}
      </ul>
      <TradeReviews r={reviews} deals={s.stats} who="bà con" />
      {!own && <p className="text-stone-600">Loại nơi mua, giá và số lượng do họ tự ghi, app chưa kiểm tra.</p>}
      {!own && <ReportButton profileId={s.id} market what={s.name} />}
    </div>
  );
}

export default function BuyPlacePage({ params }: PageProps<"/cho/thu-mua/[id]">) {
  return (
    <>
      <Suspense fallback={<Loading />}>
        <PlacePage params={params} />
      </Suspense>
      <AppNav />
    </>
  );
}
