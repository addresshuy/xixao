import { Ico } from "@/components/ico";
import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Loading } from "@/components/loading";
import { formatDateVN, todayVN } from "@/lib/constants";
import { cropOf } from "@/lib/crops";
import { SHOP_STATUS } from "@/lib/family";
import { planOf, type Plot } from "@/lib/plots";
import { createClient } from "@/lib/supabase/server";
import { readVariety } from "@/lib/variety";
import { OrderForm, type OrderItem } from "./order-form";

export const metadata: Metadata = { title: "Hàng quê nhà mình" };

type PublicShop = {
  id: string;
  title: string;
  ship_date: string;
  pickup: string | null;
  status: string;
  seller: string | null;
  farmer: string | null;
  place: string | null;
  orders: number;
  items: { id: string; name: string; unit: string; price: number; seller: string | null; plot: Plot | null }[];
};

/** Hành trình thửa ruộng: ngày gieo, các việc đã làm theo lịch, ngày thu. Không có tên/vị trí thửa. */
function Journey({ plot }: { plot: Plot }) {
  const crop = cropOf(plot);
  const done = planOf(plot).filter((t) => t.done && !t.isHarvest);
  const variety = readVariety(plot.variety);
  const today = todayVN();
  return (
    <details className="rounded-2xl bg-mint/50 p-3" data-testid="journey">
      <summary className="cursor-pointer font-semibold text-brand-dark"><Ico e="🌱" /> Xem hành trình từ ruộng ({done.length} việc đã làm)</summary>
      <ol className="mt-2 flex flex-col gap-1 border-l-4 border-brand pl-3">
        <li>
          <b>{formatDateVN(plot.start_date)}</b>, Gieo trồng {crop.label.toLowerCase()}
          {variety ? `, giống ${variety.name}` : ""}
        </li>
        {done.map((t) => (
          <li key={t.key}>
            <b>{formatDateVN(t.date)}</b>, {t.title}
          </li>
        ))}
        <li>
          <b>{formatDateVN(plot.harvest_date)}</b>, {plot.harvest_date <= today ? "Thu hoạch" : "Dự kiến thu hoạch"}
        </li>
      </ol>
      {variety && variety.traits.length > 0 && <p className="mt-2 text-stone-700">Đặc điểm: {variety.traits.join(", ")}</p>}
      <p className="mt-2 text-sm text-stone-600">Ngày theo lịch chủ ruộng ghi trên app Xì Xào.</p>
    </details>
  );
}

async function Shop({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  if (!/^[a-z0-9]{8}$/.test(code)) notFound();
  const supabase = await createClient();
  const { data } = await supabase.rpc("family_shop_public", { p_code: code });
  const shop = data as PublicShop | null;
  if (!shop) notFound();
  const open = shop.status === "open" && shop.ship_date > todayVN();
  const items: OrderItem[] = shop.items.map((it) => ({
    id: it.id,
    name: it.name,
    unit: it.unit,
    price: it.price,
    seller: it.seller,
    icon: it.plot ? cropOf(it.plot).icon : "🧺",
    journey: it.plot ? <Journey plot={it.plot} /> : null,
  }));
  return (
    <div className="flex flex-col gap-4">
      <header className="rounded-3xl bg-brand p-5 text-white">
        <p className="text-sm opacity-90">Hàng quê nhà mình</p>
        <h1 className="text-2xl font-extrabold">{shop.title}</h1>
        <p className="mt-1">
          {shop.farmer ? `Ruộng nhà ${shop.farmer}` : ""}
          {shop.place ? `, ${shop.place}` : ""}
        </p>
        <p className="mt-2 rounded-xl bg-white/15 p-2">
          <Ico e="🚌" /> Gửi xe {formatDateVN(shop.ship_date)}
          {shop.pickup ? `, nhận ở ${shop.pickup}` : ""}
          {shop.seller ? `, ${shop.seller} nhận đơn` : ""}
        </p>
      </header>
      {!open && <p className="rounded-2xl bg-amber-50 p-3 text-lg font-semibold" role="status">{shop.status === "open" ? "Đợt này đã hết hạn đặt." : SHOP_STATUS[shop.status]}. Hẹn đợt sau nhé!</p>}
      {shop.orders > 0 && <p className="text-stone-600">{shop.orders} người đã đặt đợt này.</p>}
      <OrderForm code={code} items={items} open={open} />
      <p className="pb-6 text-center text-sm text-stone-500">Không cần cài app. Bạn chuyển khoản thẳng cho người bán; Xì Xào không giữ tiền.</p>
    </div>
  );
}

export default function PublicShopPage({ params }: PageProps<"/nha/[code]">) {
  return (
    <div className="flex flex-col gap-4 pt-4">
      <Suspense fallback={<Loading />}>
        <Shop params={params} />
      </Suspense>
    </div>
  );
}
