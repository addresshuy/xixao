import { Ico } from "@/components/ico";
import Link from "next/link";
import type { SupabaseClient } from "@supabase/supabase-js";
import { ContactButtons } from "@/components/contact-buttons";
import { ExpertBadge } from "@/components/expert-badge";
import { formatDistance, rankByProximity } from "@/lib/geo";
import { haulVehicle } from "@/lib/haul";
import { PAY_TERMS, VEHICLES, type Listing } from "@/lib/market";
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
  haul_vehicle: string | null;
};
const COLS = "id, full_name, phone, commune, district, lat, lng, rating_avg, rating_count, expert, vehicles, pay_terms, buy_crops, buy_radius_km, haul_on, haul_vehicle";

export const hasTruck = (b: Pick<Buyer, "vehicles" | "haul_on">) => b.vehicles.length > 0 || b.haul_on;

function trucks(b: Buyer) {
  const v = b.vehicles.map((x) => VEHICLES.find((y) => y.value === x)).filter(Boolean).map((x) => `${x!.icon} ${x!.label}`);
  if (!v.length && b.haul_on) {
    const h = haulVehicle(b.haul_vehicle);
    if (h) v.push(`${h.icon} ${h.label}`);
  }
  return v.join(", ");
}

/**
 * Sau khi đăng bán: thương lái quanh đây mua loại này, chia 2 nhóm.
 * Có xe: tới tận ruộng lấy, bác khỏi thuê xe. Chưa có xe: bác chở tới chỗ họ, có nút Tìm xe chở hàng.
 * Giá cả hai bên tự thương lượng.
 */
export async function BuyersNear({ supabase, l, tab, offered }: { supabase: SupabaseClient; l: Listing; tab: "co" | "khong"; offered: Set<string> }) {
  const { data } = await supabase
    .from("profiles")
    .select(COLS)
    .eq("role", "buyer")
    .eq("is_banned", false)
    .neq("id", l.owner_id)
    .limit(300);
  const all = ((data ?? []) as Buyer[]).filter((b) => b.full_name && (b.buy_crops.length === 0 || (l.crop !== "khac" && b.buy_crops.includes(l.crop))));
  const near = rankByProximity(l, all).filter((r) => (r.km != null ? r.km <= Math.max(10, r.item.buy_radius_km ?? 30) : r.tier <= 2));
  const withTruck = near.filter((r) => hasTruck(r.item));
  const noTruck = near.filter((r) => !hasTruck(r.item));
  const list = (tab === "co" ? withTruck : noTruck).slice(0, 15);
  const tabCls = "flex flex-1 flex-col rounded-2xl border-2 p-3 text-left aria-[current=page]:border-brand aria-[current=page]:bg-mint border-stone-200 bg-white";

  return (
    <section className="flex flex-col gap-3 scroll-mt-20" id="thuong-lai" data-testid="buyers-near">
      <h2 className="text-xl font-bold"><Ico e="🛻" /> Thương lái quanh đây mua {l.crop_label.toLowerCase()}</h2>
      <p className="text-stone-700">Bác muốn bán sao? Giá cả hai bên tự thương lượng.</p>
      <div className="flex gap-2">
        <Link href={`?xe=co#thuong-lai`} scroll={false} aria-current={tab === "co" ? "page" : undefined} className={tabCls} data-testid="tab-truck">
          <span className="font-bold">Có xe ({withTruck.length})</span>
          <span className="text-sm text-stone-600">Tới tận nơi lấy, bác khỏi thuê xe</span>
        </Link>
        <Link href={`?xe=khong#thuong-lai`} scroll={false} aria-current={tab === "khong" ? "page" : undefined} className={tabCls} data-testid="tab-no-truck">
          <span className="font-bold">Chưa có xe ({noTruck.length})</span>
          <span className="text-sm text-stone-600">Bác chở hàng tới chỗ họ</span>
        </Link>
      </div>
      {tab === "khong" && (
        <Link href={`/xe-cho/dang?tin=${l.id}`} className="flex flex-col gap-1 rounded-2xl bg-amber-50 p-4" data-testid="find-truck">
          <span className="text-lg font-bold"><Ico e="🚚" /> Tìm xe chở hàng</span>
          <span className="text-stone-700">Người có xe quanh đây nhận chở, bác chọn xe và tự thỏa giá cước.</span>
        </Link>
      )}
      {list.length === 0 && (
        <p className="rounded-2xl bg-stone-50 p-4 text-stone-700">
          {tab === "co" ? "Chưa có thương lái có xe mua loại này quanh đây." : "Chưa có thương lái nào khác quanh đây."} Thương lái gần bạn vẫn được báo khi có tin bán mới.
        </p>
      )}
      <ul className="flex flex-col gap-2">
        {list.map(({ item: b, km, sameCommune }) => {
          const pay = b.pay_terms.map((x) => PAY_TERMS.find((y) => y.value === x)?.label).filter(Boolean).join(", ");
          const dist = formatDistance(km, sameCommune);
          return (
            <li key={b.id} className="card flex flex-col gap-2" data-testid="buyer-row">
              <div className="flex flex-wrap items-center gap-2">
                <Link href={`/nguoi/${b.id}`} className="text-lg font-bold underline decoration-stone-300 underline-offset-4">{b.full_name}</Link>
                {b.expert && <ExpertBadge />}
                {offered.has(b.id) && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-sm font-semibold text-amber-900">Đã gửi giá</span>}
              </div>
              <p className="text-stone-700">
                {hasTruck(b) ? trucks(b) : "Chưa có xe, bác chở tới"}
                {dist ? `, cách ${dist}` : b.commune ? `, ${b.commune}` : ""}
                {formatRating(b.rating_avg, b.rating_count) ? `, ${formatRating(b.rating_avg, b.rating_count)}` : ""}
              </p>
              {pay && <p className="text-sm text-stone-600"><Ico e="💵" /> {pay}</p>}
              <div className="flex gap-2">
                <ContactButtons toId={b.id} phone={b.phone} />
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** Đơn đã chốt với thương lái chưa có xe: nhắc tìm xe chở tới. */
export async function NeedTruckBanner({ supabase, listingId, buyerIds }: { supabase: SupabaseClient; listingId: string; buyerIds: string[] }) {
  if (!buyerIds.length) return null;
  const { data } = await supabase.from("profiles").select("id, full_name, vehicles, haul_on").in("id", buyerIds);
  const no = ((data ?? []) as { id: string; full_name: string | null; vehicles: string[]; haul_on: boolean }[]).filter((b) => !hasTruck(b));
  if (!no.length) return null;
  return (
    <Link href={`/xe-cho/dang?tin=${listingId}`} className="flex flex-col gap-1 rounded-2xl bg-amber-50 p-4" data-testid="deal-need-truck">
      <span className="text-lg font-bold"><Ico e="🚚" /> {no[0].full_name ?? "Thương lái"} chưa có xe. Tìm xe chở hàng tới?</span>
      <span className="text-stone-700">App điền sẵn hàng, số ký, ngày lấy. Bác chọn xe và tự thỏa giá cước.</span>
    </Link>
  );
}
