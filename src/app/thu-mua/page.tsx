import { Ico } from "@/components/ico";
import { Suspense } from "react";
import Link from "next/link";
import { AppNav } from "@/components/app-nav";
import { Loading } from "@/components/loading";
import { addDays, todayVN } from "@/lib/constants";
import { buyerHasTruck, DEAL_COLUMNS, type Deal } from "@/lib/deal";
import { needsDriver } from "@/lib/deliveries";
import { OFFER_COLUMNS, REQUEST_COLUMNS, type BuyRequest, type Offer } from "@/lib/market";
import { buyKind, needs, placeName } from "@/lib/retail";
import { daysOld, priceAge } from "@/lib/supplies";
import { OfferCard, type OfferSeller } from "../cho/chao/offer-card";
import { confirmBuyPrices } from "./actions";
import { requireBuyer } from "./guard";
import { ItemRow } from "./item-row";

/** Quầy thu mua: bà con đang chào gì, bảng giá mình mua, đủ hàng chưa. */
async function MyStall() {
  const { supabase, userId, profile } = await requireBuyer();
  const today = todayVN();
  const [{ data: reqs }, { data: offerRows }, { data: dealRows }] = await Promise.all([
    supabase.from("buy_requests").select(REQUEST_COLUMNS).eq("buyer_id", userId).neq("status", "hidden").order("status", { ascending: false }).order("created_at").limit(100),
    supabase.from("produce_offers").select(`${OFFER_COLUMNS}, farmer:profiles!produce_offers_farmer_id_fkey(id, full_name, commune, rating_avg, rating_count, expert)`).eq("to_id", userId).eq("status", "pending").not("request_id", "is", null).order("created_at").limit(300),
    supabase.from("produce_offers").select(DEAL_COLUMNS).eq("buyer_id", userId).in("status", ["accepted", "done"]).gte("pickup_date", addDays(today, -200)).order("pickup_date", { ascending: false }).limit(300),
  ]);
  const all = (reqs ?? []) as unknown as BuyRequest[];
  const live = all.filter((r) => r.status === "open");
  const items = [...live, ...all.filter((r) => r.status !== "open").slice(0, 20)];
  const offers = (offerRows ?? []) as unknown as (Offer & { farmer: OfferSeller | null })[];
  const deals = (dealRows ?? []) as unknown as Deal[];
  const lack = new Map(needs(live, deals, today).map((n) => [n.r.id, n]));
  const by = new Map(all.map((r) => [r.id, r]));
  const noDriver = deals.filter(needsDriver).length;
  // Tới ngày hẹn coi hàng thì lên trước, rồi ai chào trước đứng trước
  const first = [...offers].sort((a, b) => (a.check_on ?? "9999").localeCompare(b.check_on ?? "9999")).slice(0, 2);
  const oldest = live.length ? live.reduce((a, r) => (r.price_at < a ? r.price_at : a), live[0].price_at) : null;
  const kind = buyKind(profile.buy_kind);

  return (
    <div className="flex flex-col gap-4 pt-4">
      <header>
        {kind && <span className="tag"><Ico e={kind.icon} /> {kind.label}</span>}
        <h1 className="mt-1 text-3xl leading-tight font-extrabold text-brand">{kind ? placeName(profile) : "Quầy thu mua của tôi"}</h1>
        <p className="text-stone-600">{live.length ? `Đang mua ${live.length} loại.` : "Chưa ghi đang mua gì."}</p>
      </header>
      {!kind && (
        <Link href="/ho-so/noi-nhan" className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-950" data-testid="ask-kind">
          <b className="block text-lg">Bạn mua cho chợ, siêu thị hay bách hoá?</b>
          Ghi một lần thì bà con mới thấy quầy của bạn trong Nơi thu mua. <span className="font-semibold underline">Ghi ngay</span>
        </Link>
      )}
      {kind && profile.lat == null && (
        <Link href="/ho-so#sua" className="rounded-2xl bg-amber-50 p-4 text-amber-950"><b className="block text-lg">Quầy chưa có vị trí</b>Bà con gần đây khó thấy bạn. <span className="font-semibold underline">Chọn vị trí</span></Link>
      )}
      {kind && profile.buy_truck == null && !buyerHasTruck(profile) && (
        <Link href="/ho-so/xe-thu-mua" className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-950" data-testid="ask-truck"><b className="block text-lg">Bạn có xe tới lấy hàng không?</b>Ghi một lần, bà con biết khỏi tìm xe. <span className="font-semibold underline">Ghi ngay</span></Link>
      )}

      {offers.length > 0 && (
        <section className="flex flex-col gap-3" data-testid="stall-offers">
          <h2 className="text-xl font-bold">Bà con chào hàng ({offers.length})</h2>
          {first.map((o) => <OfferCard key={o.id} o={o} title={by.get(o.request_id!)?.crop_label ?? "Nông sản"} seller={o.farmer} listed={by.get(o.request_id!) ?? null} />)}
          {offers.length > first.length && <Link href="/thu-mua/chao" className="btn-line">Xem hết {offers.length} lời chào</Link>}
        </section>
      )}

      <nav className="grid grid-cols-2 gap-2" aria-label="Việc của quầy">
        {[
          { href: "/thu-mua/chao", icon: "🧺", label: "Hàng được chào", n: offers.length ? `${offers.length} đang chờ` : null },
          { href: "/cho/cua-toi", icon: "📒", label: "Đơn mua", n: null },
          { href: "/giao-hang", icon: "🚚", label: "Hàng về", n: noDriver ? `${noDriver} chưa ai lấy` : null },
          { href: "/thu-chi", icon: "💰", label: "Sổ thu chi", n: null },
        ].map((x) => (
          <Link key={x.href} href={x.href} className="card flex min-h-24 flex-col items-center justify-center gap-1 p-3! text-center text-lg leading-tight font-semibold">
            <span className="text-3xl text-brand"><Ico e={x.icon} /></span>
            {x.label}{x.n && <span className="rounded-full bg-red-700 px-2.5 text-sm font-bold text-white">{x.n}</span>}
          </Link>
        ))}
      </nav>

      <h2 className="text-xl font-bold">Bảng giá thu mua</h2>
      {oldest && daysOld(oldest) >= 1 && (
        <form action={confirmBuyPrices} className="card flex flex-col gap-2">
          <p>Có giá {priceAge(oldest)}. Giá không đổi thì bấm một cái cho bà con yên tâm.</p>
          <button className="btn-soft w-full"><Ico e="✔" /> Giá vẫn như cũ</button>
        </form>
      )}
      {items.length === 0 && <p className="rounded-2xl bg-stone-50 p-4 text-lg">Ghi loại bạn mua, giá bao nhiêu, cần bao nhiêu ký. Chủ ruộng đang trồng loại đó gần bạn được báo ngay.</p>}
      <ul className="flex flex-col gap-3">
        {items.map((r) => {
          const mine = offers.filter((o) => o.request_id === r.id);
          const n = lack.get(r.id);
          return <ItemRow key={`${r.id}${r.price_min}${r.price_max}${r.status}`} r={r} offered={{ n: mine.length, kg: mine.reduce((s, o) => s + Number(o.quantity_kg), 0) }} need={n ? { label: n.label, have: n.have, lack: n.lack } : null} />;
        })}
      </ul>
      <Link href="/cho/can-mua/moi" className="btn-primary"><Ico e="➕" /> Thêm loại cần mua</Link>

      <div className="flex flex-col gap-2">
        {kind && <Link href={`/cho/thu-mua/${userId}`} className="btn-line"><Ico e="👀" /> Xem như bà con thấy</Link>}
        <Link href="/cho" className="btn-line"><Ico e="🔎" /> Hàng bà con đang rao bán</Link>
        <Link href="/ho-so/noi-nhan" className="btn-line"><Ico e="🏠" /> Tên nơi mua, chỗ và giờ nhận hàng</Link>
        <Link href="/ho-so/xe-thu-mua" className="btn-line"><Ico e="🚚" /> {buyerHasTruck(profile) ? "Xe tới lấy hàng: có xe" : "Xe tới lấy hàng: chưa có"}</Link>
      </div>
    </div>
  );
}

export default function MyStallPage() {
  return (
    <>
      <Suspense fallback={<Loading />}>
        <MyStall />
      </Suspense>
      <AppNav />
    </>
  );
}
