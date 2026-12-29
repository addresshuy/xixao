import { Ico } from "@/components/ico";
import { Suspense } from "react";
import Link from "next/link";
import { AppNav } from "@/components/app-nav";
import { Loading } from "@/components/loading";
import { formatQty, OFFER_COLUMNS, type Offer } from "@/lib/market";
import { OfferCard, type OfferSeller } from "../../cho/chao/offer-card";
import { requireBuyer } from "../guard";

type Req = { crop_label: string; variety: string | null; price_min: number | null; price_max: number | null };
type Row = Offer & { farmer: OfferSeller | null; request: Req | null };

/** Mọi lô hàng bà con chào, gom theo loại: tổng sản lượng, ai ghi lịch sử trồng đứng trước rồi tới giá. */
async function Offers() {
  const { supabase, userId } = await requireBuyer();
  const { data } = await supabase
    .from("produce_offers")
    .select(`${OFFER_COLUMNS}, farmer:profiles!produce_offers_farmer_id_fkey(id, full_name, commune, rating_avg, rating_count, expert), request:buy_requests(crop_label, variety, price_min, price_max)`)
    .eq("to_id", userId)
    .not("request_id", "is", null)
    .in("status", ["pending", "declined"])
    .order("created_at", { ascending: false })
    .limit(300);
  const rows = (data ?? []) as unknown as Row[];
  const groups = new Map<string, Row[]>();
  for (const o of rows.filter((x) => x.status === "pending")) {
    const k = o.request?.crop_label ?? "Nông sản";
    groups.set(k, [...(groups.get(k) ?? []), o]);
  }
  const no = rows.filter((x) => x.status === "declined").slice(0, 10);
  const title = (o: Row) => [o.request?.crop_label ?? "Nông sản", o.request?.variety].filter(Boolean).join(" ");
  return (
    <div className="flex flex-col gap-4 pt-4">
      <Link href="/thu-mua" className="back"><Ico e="←" /> Quầy thu mua</Link>
      <h1 className="text-3xl font-extrabold text-brand">Hàng được chào</h1>
      {groups.size === 0 && <p className="rounded-2xl bg-stone-50 p-4 text-lg">Chưa có ai đang chào hàng. Giá ghi rõ, cập nhật mỗi ngày thì bà con dễ chào hơn.</p>}
      {[...groups].map(([k, list]) => (
        <section key={k} className="flex flex-col gap-3" data-testid="offer-group">
          <h2 className="text-xl font-bold">{k}: {list.length} người, tổng {formatQty(list.reduce((s, o) => s + Number(o.quantity_kg), 0))}</h2>
          {list.sort((a, b) => Number(!!b.plot_id) - Number(!!a.plot_id) || a.price_per_kg - b.price_per_kg).map((o) => <OfferCard key={o.id} o={o} title={title(o)} seller={o.farmer} listed={o.request} />)}
        </section>
      ))}
      {no.length > 0 && (
        <details>
          <summary className="cursor-pointer py-2 text-lg font-semibold text-brand">Lô không nhận ({no.length})</summary>
          <div className="flex flex-col gap-3 pt-2">{no.map((o) => <OfferCard key={o.id} o={o} title={title(o)} seller={o.farmer} listed={o.request} />)}</div>
        </details>
      )}
    </div>
  );
}

export default function OffersPage() {
  return (
    <>
      <Suspense fallback={<Loading />}>
        <Offers />
      </Suspense>
      <AppNav />
    </>
  );
}
