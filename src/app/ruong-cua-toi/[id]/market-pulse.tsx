import { Ico } from "@/components/ico";
import Link from "next/link";
import { vnd } from "@/lib/prices";

/**
 * Giá loại này quanh thửa, bà con đang chào bán, thương lái đang cần mua.
 * Sắp tới ngày thu mà đang có giá thì nhắc đăng bán trước cho thương lái giữ hàng.
 */
export function MarketPulse({
  plotId,
  crop,
  cropLabel,
  icon,
  price,
  note,
  trend,
  sellers,
  buyers,
  buyerTop,
  daysLeft,
}: {
  plotId: string;
  crop: string;
  cropLabel: string;
  icon: string;
  price: number | null;
  note: string | null;
  trend: string | null;
  sellers: number;
  buyers: number;
  buyerTop: number | null;
  daysLeft: number | null;
}) {
  const soon = daysLeft != null && daysLeft <= 30;
  const good = price != null && (trend != null || buyers > 0);
  return (
    <section className="rounded-3xl bg-amber-50 p-4 shadow-sm ring-2 ring-amber-300/60" data-testid="market-pulse" aria-label={`Giá ${cropLabel} quanh đây`}>
      <p className="font-semibold text-amber-900">
        <Ico e={icon} /> Giá {cropLabel.toLowerCase()} quanh đây
      </p>
      {price != null ? (
        <div className="mt-1 flex flex-wrap items-baseline gap-x-3">
          <p className="text-3xl font-extrabold text-amber-900">{vnd(price)} một ký</p>
          {trend && <span className="rounded-lg bg-green-100 px-2 font-bold text-green-800">{trend}</span>}
          {note && <p className="w-full text-sm text-stone-600">{note}</p>}
        </div>
      ) : (
        <p className="mt-1 text-lg text-stone-700">Tuần này chưa ai báo giá {cropLabel.toLowerCase()} gần bạn.</p>
      )}
      <div className="mt-2 flex flex-col gap-1 text-lg">
        <Link href={`/cho/loai/${crop}`} className="flex min-h-11 items-center justify-between rounded-xl bg-white px-3">
          <span><Ico e="🧺" /> Bà con đang chào bán</span>
          <b>{sellers} tin ›</b>
        </Link>
        <Link href={`/cho/thu-mua?loai=${crop}`} className="flex min-h-11 items-center justify-between rounded-xl bg-white px-3">
          <span className="min-w-0">
            <Ico e="🚚" /> Chợ, bách hoá cần mua
            {buyerTop ? <span className="block text-sm text-stone-600">trả tới {vnd(buyerTop)} một ký</span> : null}
          </span>
          <b className="shrink-0">{buyers} người ›</b>
        </Link>
      </div>
      {soon && daysLeft != null && (
        <p className="mt-2 font-semibold text-green-800" data-testid="market-cheer">
          {daysLeft > 0 ? <><Ico e="🧺" /> Còn {daysLeft} ngày nữa thu hoạch</> : <><Ico e="🧺" /> Tới ngày thu hoạch rồi</>}
          {good ? ", giá đang tốt. Đăng bán trước để người mua biết và giữ hàng." : ". Đăng bán trước để người mua biết và giữ hàng."}
        </p>
      )}
      <div className="mt-3 grid grid-cols-2 gap-2">
        <Link href={`/cho/ban?thua=${plotId}`} className="flex min-h-14 items-center justify-center rounded-2xl bg-green-700 px-2 text-center text-lg font-bold text-white">
          <Ico e="🧺" /> Đăng bán
        </Link>
        <Link href={price != null ? `/gia/${crop}` : `/gia/bao?cay=${crop}`} className="flex min-h-14 items-center justify-center rounded-2xl bg-white px-2 text-center text-lg font-bold text-amber-900">
          {price != null ? <><Ico e="💹" /> Xem bảng giá</> : <><Ico e="💹" /> Báo giá</>}
        </Link>
      </div>
    </section>
  );
}
