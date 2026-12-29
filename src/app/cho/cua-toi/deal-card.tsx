import { CalendarDays, Phone, Scale, Wallet } from "lucide-react";
import Link from "next/link";
import { CropThumb } from "@/components/crop-thumb";
import { ContactButtons } from "@/components/contact-buttons";
import { dayMonth, formatDateVN, localPhone } from "@/lib/constants";
import { bagKg, dealItem, dealKg, dealOther, dealOwed, dealPaid, dealTab, dealTitle, dealTotal, kgExact, type Deal } from "@/lib/deal";
import { lunarShort } from "@/lib/lunar";
import { cropIcon, formatQty } from "@/lib/market";
import { formatMoneyShort, formatVND } from "@/lib/money";

/** Việc đơn này đang chờ mình bấm; null nếu không có. */
export function dealAsk(d: Deal, me: string): string | null {
  const o = dealOther(d, me);
  if (d.status === "pending") return d.to_id === me ? `${o.name} hỏi ${o.buying ? "bán" : "mua"} giá ${formatVND(d.price_per_kg)}` : null;
  if (d.weigh_confirm_by === me) return d.weigh_state === "xin_sua" ? `${o.name} xin sửa lại số cân` : `Cân được ${kgExact(dealKg(d))}, đúng không?`;
  if (d.confirm_by === me && d.status === "accepted" && d.check_state === "dat" && !o.buying) return `${o.name} coi hàng rồi, trả ${formatVND(d.price_per_kg)} một ký`;
  if (d.confirm_by === me && d.status === "accepted") return `Chốt ${formatVND(d.price_per_kg)} một ký, đúng không?`;
  if (!o.buying) {
    const p = d.payments.find((x) => !x.confirmed_at && !x.rejected_at);
    if (p) return `Bạn nhận ${formatVND(Number(p.amount))} chưa?`;
  }
  return null;
}

const late = (due: string, today: string) => Math.round((Date.parse(today) - Date.parse(due)) / 86_400_000);

/** Một đơn trong danh sách: của ai, bao nhiêu ký, còn thiếu bao nhiêu, nút gọi và nút việc kế tiếp. */
export function DealCard({ d, me, today }: { d: Deal; me: string; today: string }) {
  const o = dealOther(d, me);
  const it = dealItem(d);
  const tab = dealTab(d);
  const ask = dealAsk(d, me);
  const owed = dealOwed(d);
  const paid = dealPaid(d);
  const href = d.status === "pending" ? (d.listing_id ? `/cho/${d.listing_id}` : `/cho/chao/${d.id}`) : `/cho/don/${d.id}`;
  const due = d.pickup_date <= today;
  const lateBy = d.pay_due ? late(d.pay_due, today) : 0;
  const call = o.phone ? (
    o.id ? <ContactButtons toId={o.id} phone={o.phone} again /> : <a href={`tel:+84${localPhone(o.phone).slice(1)}`} className="btn-soft w-full"><Phone aria-hidden className="h-6 w-6" /> Gọi</a>
  ) : null;
  return (
    <article className={`card flex flex-col gap-3 ${ask ? "border-amber-300! bg-amber-50!" : ""}`} data-testid="deal-card" data-tab={tab ?? ""}>
      <Link href={href} className="flex items-center gap-3">
        <span className="flex h-15 w-15 shrink-0 items-center justify-center rounded-2xl bg-mint" aria-hidden><CropThumb k={it.crop === "khac" ? it.label : it.crop} icon={cropIcon(it.crop)} size="h-13 w-13" text="text-3xl" /></span>
        <span className="min-w-0 flex-1">
          <b className="block text-lg leading-tight">{dealTitle(d)}, {d.weighed_kg != null ? `${bagKg(dealKg(d))} ký` : formatQty(d.quantity_kg)}</b>
          <span className="block text-stone-600">{o.buying ? "Mua của" : "Bán cho"} {o.name}{d.done_at ? `, ${dayMonth(new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(new Date(d.done_at)))}` : ""}</span>
        </span>
      </Link>
      {ask && <p className="text-xl leading-tight font-extrabold text-brand-dark">{ask}</p>}
      {tab === "chua" ? (
        <div className="grid grid-cols-2 gap-2 rounded-2xl bg-stone-50 p-3">
          <p><span className="block text-stone-600">{o.buying ? "Đã trả" : "Đã nhận"}</span><b className="text-xl">{formatMoneyShort(paid)}</b></p>
          <p><span className="block text-stone-600">Còn thiếu</span><b className="text-xl text-red-700">{formatMoneyShort(owed)}</b></p>
        </div>
      ) : (
        !ask && <p className="text-xl font-extrabold text-brand-dark">{formatVND(d.price_per_kg)} <span className="text-base font-semibold text-stone-600">một ký, {tab === "du" ? "" : "khoảng "}{formatMoneyShort(dealTotal(d))}</span></p>
      )}
      {tab === "chua" && d.pay_due && (
        <p className={`font-semibold ${lateBy > 0 ? "text-red-700" : "text-amber-900"}`}>Hẹn trả {formatDateVN(d.pay_due).toLowerCase()}, {lunarShort(d.pay_due)}{lateBy > 0 ? `. Trễ hẹn ${lateBy} ngày` : ""}</p>
      )}
      {tab === "dang" && !ask && d.status === "accepted" && (
        <p className="flex items-center gap-2 font-semibold text-amber-900">
          <CalendarDays aria-hidden className="h-6 w-6" />
          {d.weigh_state === "dang" ? "Đang cân" : d.weigh_state === "cho" ? `Chờ ${o.name} xác nhận số ký` : d.confirm_by ? `Chờ ${o.name} bấm đúng rồi` : `Cân ${formatDateVN(d.pickup_date).toLowerCase()}, ${lunarShort(d.pickup_date)}`}
        </p>
      )}
      {d.status === "pending" && !ask && <p className="text-stone-600">Đã nhắn giá, chờ {o.name} trả lời.</p>}
      {tab === "du" && <p className="font-semibold text-brand-dark">Đã trả đủ</p>}
      {ask ? (
        <Link href={href} className="btn-primary">Mở coi, trả lời</Link>
      ) : tab === "chua" ? (
        <>
          <Link href={`/cho/don/${d.id}/tra`} className="btn-primary"><Wallet aria-hidden className="h-6 w-6" /> {o.buying ? "Ghi tiền đã trả" : "Ghi đã nhận tiền"}</Link>
          {call}
        </>
      ) : tab === "dang" && d.status === "accepted" && due && (!d.weigh_state || d.weigh_state === "dang") ? (
        <>
          <Link href={`/cho/don/${d.id}/can`} className="btn-primary"><Scale aria-hidden className="h-6 w-6" /> {d.weigh_state ? "Cân tiếp" : "Bắt đầu cân"}</Link>
          {call}
          {!d.weigh_state && <Link href={`/cho/chot?don=${d.id}`} className="btn-line w-full"><CalendarDays aria-hidden className="h-6 w-6" /> Dời ngày</Link>}
        </>
      ) : (
        <Link href={href} className="btn-soft">Mở đơn</Link>
      )}
    </article>
  );
}
