import { Ico } from "@/components/ico";
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AppNav } from "@/components/app-nav";
import { Loading } from "@/components/loading";
import { PhoneButtons } from "@/components/phone-buttons";
import { TileSheet } from "@/components/tile-sheet";
import { dayMonth, formatDateVN, localPhone, todayVN } from "@/lib/constants";
import { formatVND } from "@/lib/money";
import { SALE_COLUMNS, type Sale } from "@/lib/shop-sales";
import { qtyText } from "@/lib/supply-groups";
import { requireDealer } from "../../guard";
import { cancelSale } from "../actions";
import { DeliveryCard } from "../delivery-card";
import { PayForm, ShipForm } from "../ship-form";

const Row = ({ k, v, cls = "" }: { k: string; v: string; cls?: string }) => (
  <p className="flex items-baseline justify-between gap-3 text-lg"><span className="text-stone-700">{k}</span><b className={cls}>{v}</b></p>
);

/** Một đơn bán: món, tiền, đã trả bao nhiêu, giao hàng. */
async function SaleDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ moi?: string }> }) {
  const { supabase, userId } = await requireDealer();
  const { id } = await params;
  const { moi } = await searchParams;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [{ data }, { data: paid }] = await Promise.all([
    supabase.from("shop_sales").select(SALE_COLUMNS).eq("id", id).eq("owner_id", userId).maybeSingle(),
    supabase.from("money_entries").select("id, amount, spent_on").eq("owner_id", userId).eq("ref", id).eq("dir", "thu").order("spent_on").order("created_at"),
  ]);
  if (!data) notFound();
  const s = data as unknown as Sale;
  const today = todayVN();
  const owed = Number(s.owed), extra = Number(s.total) - Number(s.goods);
  return (
    <>
      <header>
        <h1 className="text-3xl font-extrabold text-brand">{s.buyer_name ?? "Khách lẻ"}</h1>
        <p className="text-stone-700">Mua {formatDateVN(s.sold_on).toLowerCase()}{s.buyer_phone ? `, ${localPhone(s.buyer_phone)}` : ""}</p>
      </header>
      {moi && !s.cancelled_at && <p className="rounded-2xl bg-mint p-4 text-lg font-semibold text-brand-dark" role="status"><Ico e="✅" /> Đã ghi vào sổ và trừ kho.</p>}
      {s.cancelled_at && <p className="rounded-2xl bg-stone-100 p-4 text-lg font-semibold">Đơn này đã huỷ. Hàng đã về kho, khoản thu đã bỏ.</p>}
      <section className="card flex flex-col gap-2" data-testid="sale-money">
        <ul className="flex flex-col">
          {s.items.map((i) => (
            <li key={i.id} className="flex items-baseline justify-between gap-3 border-b border-stone-200 pb-2">
              <span><b className="block text-lg leading-tight">{i.name}</b><span className="text-stone-700">{qtyText(Number(i.qty), i.pack)} x {formatVND(Number(i.price))}</span></span>
              <b className="shrink-0">{formatVND(Number(i.amount))}</b>
            </li>
          ))}
        </ul>
        {extra > 0 && <Row k="Tiền chở" v={formatVND(extra)} />}
        <Row k="Tổng cộng" v={formatVND(Number(s.total))} cls="text-2xl" />
        {!s.cancelled_at && (
          <>
            {(paid ?? []).map((p) => <Row key={p.id as string} k={`Trả ${dayMonth(p.spent_on as string)}`} v={formatVND(Number(p.amount))} cls="text-brand-dark" />)}
            <Row k={owed > 0 ? "Còn thiếu" : "Đã trả đủ"} v={owed > 0 ? formatVND(owed) : ""} cls="text-2xl text-red-700" />
          </>
        )}
      </section>
      {!s.cancelled_at && owed > 0 && (
        <TileSheet variant="main" icon="💵" label="Khách trả thêm tiền" title="Khách trả tiền">
          <PayForm sale={s.id} owed={owed} today={today} />
        </TileSheet>
      )}
      {!s.cancelled_at && (s.ship === "lay" ? (
        <>
          {s.buyer_phone && <PhoneButtons phone={s.buyer_phone} who={s.buyer_name ?? "khách"} />}
          <TileSheet variant="button" icon="🚚" label="Khách nhờ giao hàng" title="Giao hàng">
            <ShipForm s={s} today={today} />
          </TileSheet>
        </>
      ) : <DeliveryCard s={s} today={today} />)}
      {!s.cancelled_at && (
        <details className="rounded-2xl border border-stone-200 p-4">
          <summary className="cursor-pointer font-semibold text-red-700">Ghi nhầm, hoặc khách trả lại hàng</summary>
          <form action={cancelSale} className="mt-3 flex flex-col gap-2">
            <input type="hidden" name="sale" value={s.id} />
            <p>Huỷ đơn thì hàng cộng lại vào kho, tiền thu của đơn này bỏ khỏi sổ. {s.trip?.status === "booked" && "Đơn đang có xe nhận, bạn báo người chở nữa nhé."}</p>
            <button className="min-h-13 rounded-2xl bg-red-700 px-4 py-3 text-lg font-bold text-white">Huỷ đơn này</button>
          </form>
        </details>
      )}
      <Link href="/cua-hang/ban/moi" className="btn-line"><Ico e="➕" /> Ghi đơn khác</Link>
    </>
  );
}

export default function SalePage({ params, searchParams }: PageProps<"/cua-hang/ban/[id]">) {
  return (
    <div className="flex flex-col gap-4 pt-4">
      <Link href="/cua-hang/ban" className="back"><Ico e="←" /> Sổ bán hàng</Link>
      <Suspense fallback={<Loading />}>
        <SaleDetail params={params} searchParams={searchParams as Promise<{ moi?: string }>} />
      </Suspense>
      <AppNav />
    </div>
  );
}
