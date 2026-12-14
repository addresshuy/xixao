import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AppNav } from "@/components/app-nav";
import { ListingCard, RequestCard } from "@/components/listing-card";
import { Loading } from "@/components/loading";
import {
  LISTING_COLUMNS,
  OFFER_COLUMNS,
  REQUEST_COLUMNS,
  type BuyRequest,
  formatQty,
  type Listing,
  type Offer,
} from "@/lib/market";
import { todayVN } from "@/lib/constants";
import { formatMoneyShort } from "@/lib/money";
import { getCurrentProfile } from "@/lib/supabase/server";
import { Ledger } from "@/components/ledger/ledger";
import { OfferRow, type OfferPerson } from "../offer-row";

const PERSON = "id, full_name, phone, rating_avg, rating_count, expert";
type OfferFull = Offer & {
  buyer: OfferPerson | null;
  farmer: OfferPerson | null;
  listing: { crop_label: string; variety: string | null } | null;
  request: { crop_label: string; variety: string | null } | null;
};

/** Đơn của tôi: đề nghị cần trả lời, đơn đã chốt, đề nghị đã gửi, và các tin mình đã đăng. */
async function MyMarketContent() {
  const { supabase, userId, profile } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  const role = profile?.role;
  if (role !== "farmer" && role !== "buyer") redirect("/cho");

  const { data: offerData } = await supabase
    .from("produce_offers")
    .select(
      `${OFFER_COLUMNS}, buyer:profiles!produce_offers_buyer_id_fkey(${PERSON}), farmer:profiles!produce_offers_farmer_id_fkey(${PERSON}),
       listing:produce_listings(crop_label, variety), request:buy_requests(crop_label, variety)`,
    )
    .or(`buyer_id.eq.${userId},farmer_id.eq.${userId}`)
    .order("updated_at", { ascending: false })
    .limit(100);
  const offers = (offerData ?? []) as unknown as OfferFull[];
  const { data: rated } = await supabase.from("ratings").select("offer_id, stars").eq("from_id", userId).in("offer_id", offers.map((o) => o.id));
  const starsOf = (oid: string) => rated?.find((r) => r.offer_id === oid)?.stars ?? null;

  const groups = [
    { key: "in", title: "🔔 Cần bạn trả lời", list: offers.filter((o) => o.status === "pending" && o.to_id === userId) },
    { key: "deal", title: "🤝 Đơn đã chốt, chờ giao", list: offers.filter((o) => o.status === "accepted") },
    { key: "out", title: "⏳ Đã gửi, chờ bên kia", list: offers.filter((o) => o.status === "pending" && o.from_id === userId) },
    { key: "done", title: "✅ Đã giao xong", list: offers.filter((o) => o.status === "done") },
  ];

  // Thu (chủ ruộng bán) / chi (thương lái mua) tháng này: đơn đã chốt hoặc đã giao, theo ngày lấy hàng
  const month = todayVN().slice(0, 7);
  const deals = offers.filter((o) => (o.status === "accepted" || o.status === "done") && o.pickup_date.startsWith(month));
  const dealSum = deals.reduce((s, o) => s + o.price_per_kg * Number(o.quantity_kg), 0);
  const doneSum = deals.filter((o) => o.status === "done").reduce((s, o) => s + o.price_per_kg * Number(o.quantity_kg), 0);
  const money =
    role === "buyer" ? (
      <div data-testid="market-money">
        <Ledger
          supabase={supabase}
          userId={userId}
          role="buyer"
          variant="wide"
          auto={deals.map((o) => {
            const it = o.listing ?? o.request;
            return {
              dir: "chi" as const,
              label: `Mua ${it?.crop_label.toLowerCase() ?? "nông sản"}${o.status === "done" ? " ✅" : ""}`,
              sub: `${o.pickup_date.slice(8, 10)}/${o.pickup_date.slice(5, 7)} · ${formatQty(o.quantity_kg)} · ${o.farmer?.full_name ?? "Nông dân"}`,
              amount: o.price_per_kg * Number(o.quantity_kg),
            };
          })}
          autoNote="Đơn đã chốt trên chợ tự cộng vào chi. Bán lại được bao nhiêu, tiền xe, bốc xếp bạn ghi thêm để biết lời lỗ."
        />
      </div>
    ) : (
    <section className="rounded-2xl bg-amber-50 p-4" data-testid="market-money">
      <p className="text-amber-900">{role === "buyer" ? "🧾 Chi mua hàng" : "💰 Thu bán hàng"} tháng {Number(month.slice(5))}</p>
      <p className="text-3xl font-bold text-amber-800">{formatMoneyShort(dealSum)}</p>
      <p className="text-stone-700">
        {deals.length} đơn đã chốt{doneSum ? ` · đã giao xong ${formatMoneyShort(doneSum)}` : ""}
      </p>
    </section>
    );

  let mine: React.ReactNode = null;
  if (role === "farmer") {
    const { data } = await supabase.from("produce_listings").select(LISTING_COLUMNS).eq("owner_id", userId).order("created_at", { ascending: false }).limit(30);
    const list = (data ?? []) as unknown as Listing[];
    mine = (
      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-bold">🧺 Hàng tôi đăng bán</h2>
        {list.length === 0 && <p className="rounded-2xl bg-stone-50 p-4 text-stone-700">Bạn chưa đăng bán gì.</p>}
        {list.map((l) => (
          <ListingCard key={l.id} l={l} />
        ))}
        <Link href="/cho/ban" className="btn-primary">🧺 Đăng bán nông sản</Link>
      </section>
    );
  } else {
    const { data } = await supabase.from("buy_requests").select(REQUEST_COLUMNS).eq("buyer_id", userId).order("created_at", { ascending: false }).limit(30);
    const list = (data ?? []) as unknown as BuyRequest[];
    mine = (
      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-bold">🛻 Tin cần mua của tôi</h2>
        {list.length === 0 && <p className="rounded-2xl bg-stone-50 p-4 text-stone-700">Bạn chưa đăng tin cần mua.</p>}
        {list.map((r) => (
          <RequestCard key={r.id} r={r} />
        ))}
        <Link href="/cho/can-mua/moi" className="btn-primary">🛻 Đăng tin cần mua</Link>
      </section>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <Link href={role === "buyer" ? "/cho" : "/cho/can-mua"} className="text-brand underline">← Chợ</Link>
        <h1 className="mt-2 text-3xl font-extrabold text-brand">Đơn của tôi</h1>
      </div>
      {money}
      {offers.length === 0 && (
        <p className="rounded-2xl bg-stone-50 p-4 text-lg text-stone-700">
          {role === "buyer" ? "Bạn chưa gửi giá hỏi mua tin nào. Vào chợ, chọn hàng rồi bấm “Gửi giá hỏi mua”." : "Chưa có đề nghị mua bán nào. Đăng bán, hoặc báo có hàng cho thương lái đang cần mua."}
        </p>
      )}
      {groups.map(
        (g) =>
          g.list.length > 0 && (
            <section key={g.key} className="flex flex-col gap-3">
              <h2 className="text-xl font-bold">
                {g.title} ({g.list.length})
              </h2>
              {g.list.map((o) => {
                const item = o.listing ?? o.request;
                const title = item ? item.crop_label + (item.variety ? ` · ${item.variety}` : "") : null;
                return (
                  <div key={o.id} className="flex flex-col gap-1">
                    <OfferRow o={o} viewerId={userId} other={o.buyer_id === userId ? o.farmer : o.buyer} title={title} myStars={starsOf(o.id)} />
                    <Link href={o.listing_id ? `/cho/${o.listing_id}` : `/cho/can-mua/${o.request_id}`} className="px-2 text-brand underline">
                      Xem tin
                    </Link>
                  </div>
                );
              })}
            </section>
          ),
      )}
      {mine}
    </div>
  );
}

export default function MyMarketPage() {
  return (
    <>
      <Suspense fallback={<Loading />}>
        <MyMarketContent />
      </Suspense>
      <AppNav />
    </>
  );
}
