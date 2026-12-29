import { Ico } from "@/components/ico";
import Link from "next/link";
import type { SupabaseClient } from "@supabase/supabase-js";
import { MarketContact } from "@/components/market-contact";
import { ExpertBadge } from "@/components/expert-badge";
import { buyerHasTruck } from "@/lib/deal";
import { formatDistance, rankByProximity } from "@/lib/geo";
import { formatLoad, haulVehicle } from "@/lib/haul";
import { PAY_TERMS, VEHICLES, type Listing } from "@/lib/market";
import { buyKind, isRetail, buysHow, placeName } from "@/lib/retail";
import { formatRating } from "@/lib/specialties";

type Buyer = {
  id: string;
  full_name: string | null;
  phone: string | null;
  commune: string | null;
  district: string | null;
  lat: number | null;
  lng: number | null;
  rating_avg: number | null;
  rating_count: number | null;
  expert: boolean;
  vehicles: string[];
  pay_terms: string[];
  buy_crops: string[];
  buy_radius_km: number | null;
  haul_on: boolean;
  buy_truck: boolean | null;
  buy_truck_kg: number | null;
  haul_vehicle: string | null;
  buy_kind: string | null;
  receive_place: string | null;
  receive_hours: string | null; buy_market: string | null;
};
const COLS = "id, full_name, phone, commune, district, lat, lng, rating_avg, rating_count, expert, vehicles, pay_terms, buy_crops, buy_radius_km, haul_on, haul_vehicle, buy_truck, buy_truck_kg, buy_kind, receive_place, receive_hours, buy_market";

function trucks(b: Buyer) {
  const v: string[] = b.vehicles.map((x) => VEHICLES.find((y) => y.value === x)).filter(Boolean).map((x) => x!.label);
  if (!v.length && b.haul_on) {
    const h = haulVehicle(b.haul_vehicle);
    if (h) v.push(h.label);
  }
  if (b.buy_truck_kg) v.push(`chở được ${formatLoad(b.buy_truck_kg)}`);
  return v.join(", ");
}

type Tab = "tat-ca" | "co" | "khong";

/**
 * Sau khi đăng bán: thương lái quanh đây mua loại này. Có xe thì tới ruộng lấy, chủ ruộng khỏi thuê xe;
 * chưa có xe thì chủ ruộng lo chở. Giá cả hai bên tự thương lượng.
 */
export async function BuyersNear({ supabase, l, lot, tab, offered }: { supabase: SupabaseClient; l: Listing; lot: string; tab: Tab; offered: Set<string> }) {
  const { data } = await supabase
    .from("profiles")
    .select(COLS)
    .eq("role", "buyer")
    .eq("is_banned", false)
    .neq("id", l.owner_id)
    .limit(300);
  const all = ((data ?? []) as Buyer[]).filter((b) => b.full_name && (b.buy_crops.length === 0 || (l.crop !== "khac" && b.buy_crops.includes(l.crop))));
  const near = rankByProximity(l, all).filter((r) => (r.km != null ? r.km <= Math.max(10, r.item.buy_radius_km ?? 30) : r.tier <= 2));
  // Nơi bán cho người ăn đứng trước người mua gom; cùng loại thì giữ thứ tự gần xa
  near.sort((a, b) => Number(isRetail(b.item.buy_kind)) - Number(isRetail(a.item.buy_kind)));
  const withTruck = near.filter((r) => buyerHasTruck(r.item));
  const noTruck = near.filter((r) => !buyerHasTruck(r.item));
  const list = (tab === "co" ? withTruck : tab === "khong" ? noTruck : near).slice(0, 15);
  const TABS: { v: Tab; t: string; n: number }[] = [
    { v: "tat-ca", t: "Tất cả", n: near.length },
    { v: "co", t: "Có xe", n: withTruck.length },
    { v: "khong", t: "Chưa có xe", n: noTruck.length },
  ];

  return (
    <section className="flex flex-col gap-3 scroll-mt-20" id="thuong-lai" data-testid="buyers-near">
      <h2 className="text-xl font-bold">Ai mua {l.crop_label.toLowerCase()}?</h2>
      <p className="text-stone-700">Chợ, siêu thị, bách hoá mua trực tiếp nên đứng trước. Ai có xe thì tới ruộng lấy, bạn khỏi thuê xe.</p>
      <nav className="grid grid-cols-3 gap-1 rounded-2xl bg-stone-100 p-1" aria-label="Lọc nơi mua">
        {TABS.map((t) => (
          <Link
            key={t.v}
            href={`?xe=${t.v}#thuong-lai`}
            scroll={false}
            aria-current={tab === t.v ? "page" : undefined}
            data-testid={t.v === "co" ? "tab-truck" : t.v === "khong" ? "tab-no-truck" : "tab-all"}
            className={`flex min-h-14 flex-col items-center justify-center rounded-xl text-center leading-tight ${tab === t.v ? "bg-brand font-bold text-white" : "font-semibold text-stone-700"}`}
          >
            {t.t} <b>{t.n}</b>
          </Link>
        ))}
      </nav>
      {list.length === 0 && (
        <p className="rounded-2xl bg-stone-50 p-4 text-stone-700">
          {tab === "co" ? "Chưa có nơi nào có xe mua loại này quanh đây." : tab === "khong" ? "Nơi mua quanh đây đều có xe." : "Chưa có chợ, bách hoá nào mua loại này quanh đây."} Chợ, bách hoá gần bạn vẫn được báo khi có tin bán mới.
        </p>
      )}
      <ul className="flex flex-col gap-3">
        {list.map(({ item: b, km, sameCommune }) => {
          const pay = b.pay_terms.map((x) => PAY_TERMS.find((y) => y.value === x)?.label).filter(Boolean).join(", ");
          const dist = formatDistance(km, sameCommune);
          const truck = buyerHasTruck(b);
          const t = trucks(b);
          return (
            <li key={b.id} className="card flex flex-col gap-2" data-testid="buyer-row">
              <div className="flex flex-wrap items-center gap-2">
                <Link href={b.buy_kind ? `/cho/thu-mua/${b.id}` : `/nguoi/${b.id}`} className="text-lg font-bold underline decoration-stone-300 underline-offset-4">{placeName(b)}</Link>
                {b.buy_kind && <span className="tag">{buyKind(b.buy_kind)?.label}</span>}
                {b.buy_kind && <span className={`rounded-full px-2.5 py-0.5 text-sm font-semibold ${isRetail(b.buy_kind) ? "bg-brand text-white" : "bg-stone-100 text-stone-700"}`}>{buysHow(b.buy_kind, b.buy_market)}</span>}
                {b.expert && <ExpertBadge />}
                {offered.has(b.id) && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-sm font-semibold text-amber-900">Đã trả giá</span>}
              </div>
              <span className={`tag self-start ${truck ? "bg-mint text-brand-dark" : "bg-amber-100 text-amber-900"}`}><Ico e="🚚" /> {truck ? "Có xe, tới ruộng lấy" : "Chưa có xe"}</span>
              <p className="text-stone-700">
                {[truck ? t : "Bạn lo xe chở tới", dist ? `cách ${dist}` : b.commune, formatRating(b.rating_avg, b.rating_count)].filter(Boolean).map((x, i) => (i ? `, ${x}` : x)).join("")}
              </p>
              {!truck && b.receive_place && <p className="text-stone-700">Nhận hàng ở {[b.receive_place, b.receive_hours].filter(Boolean).join(", ")}</p>}
              {pay && <p className="text-stone-600">Trả tiền: {pay}</p>}
              <MarketContact toId={b.id} phone={b.phone} name={b.full_name} listing={l.id} lot={lot} buying={false} />
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** Đơn đã chốt mà chủ ruộng lo xe: nhắc tìm xe chở tới. */
export async function NeedTruckBanner({ supabase, listingId }: { supabase: SupabaseClient; listingId: string }) {
  const { data } = await supabase
    .from("produce_offers")
    .select("id, truck, buyer:profiles!produce_offers_buyer_id_fkey(full_name, vehicles, haul_on, buy_truck)")
    .eq("listing_id", listingId)
    .eq("status", "accepted");
  type R = { id: string; truck: string | null; buyer: { full_name: string | null; vehicles: string[]; haul_on: boolean; buy_truck: boolean | null } | null };
  const no = ((data ?? []) as unknown as R[]).find((o) => (o.truck ?? (buyerHasTruck(o.buyer) ? "buyer" : "farmer")) === "farmer");
  if (!no) return null;
  return (
    <Link href={`/xe-cho/dang?tin=${listingId}`} className="flex flex-col gap-1 rounded-2xl bg-amber-50 p-4" data-testid="deal-need-truck">
      <span className="text-lg font-bold"><Ico e="🚚" /> Bạn lo xe chở cho {no.buyer?.full_name ?? "người mua"}. Tìm xe chở hàng?</span>
      <span className="text-stone-700">App điền sẵn hàng, số ký, ngày lấy. Bạn gọi hỏi xe, hai bên tự thoả giá chở.</span>
    </Link>
  );
}
