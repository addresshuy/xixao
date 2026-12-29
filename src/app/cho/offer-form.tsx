"use client";

import { Ico } from "@/components/ico";
import { useFormAction } from "@/lib/use-form-action";
import { DateQuick } from "@/components/date-quick";
import { makeOffer, type OfferState } from "./actions";
import { PriceInput, QtyInput } from "./form-parts";

/** Bên mua "Hỏi mua" một tin bán: gửi giá cho chủ ruộng. Đã có đề nghị đang chờ thì gửi lại là sửa đề nghị đó. */
export function OfferForm({
  targetId,
  defaultPrice,
  defaultQtyKg,
  defaultDate,
  today,
  editing,
}: {
  targetId: string;
  defaultPrice: number | null;
  defaultQtyKg: number;
  defaultDate: string;
  today: string;
  editing: boolean;
}) {
  const [state, action, pending] = useFormAction<OfferState>(makeOffer, null);
  const ton = defaultQtyKg >= 1000;
  return (
    <form action={action} className="card flex flex-col gap-4 border-2 border-brand">
      <h2 className="text-xl font-bold"><Ico e="💰" /> Hỏi mua: gửi giá cho chủ ruộng</h2>
      <input type="hidden" name="listing_id" value={targetId} />
      <PriceInput name="price" label="Giá bạn trả" defaultValue={defaultPrice} />
      <QtyInput label="Mua bao nhiêu?" defaultValue={ton ? String(Math.round(defaultQtyKg / 100) / 10).replace(".", ",") : Math.round(defaultQtyKg)} defaultTon={ton} />
      <div>
        <label className="label" htmlFor="pickup_date">Ngày tới lấy hàng</label>
        <DateQuick label="Ngày tới lấy hàng" id="pickup_date" name="pickup_date" today={today} defaultValue={defaultDate} required />
      </div>
      <div>
        <label className="label" htmlFor="terms">Thoả thuận chất lượng, cách trả tiền</label>
        <textarea
          id="terms"
          name="terms"
          rows={3}
          maxLength={500}
          className="input"
          placeholder="Ví dụ: độ ẩm dưới 17%, hàng dập trừ ký, trả tiền mặt khi cân"
        />
      </div>
      {state?.msg && <p className={state.ok ? "font-semibold text-green-800" : "font-semibold text-red-700"}>{state.msg}</p>}
      <button className="btn-primary" disabled={pending}>
        {pending ? "Đang gửi..." : editing ? "Sửa đề nghị" : "Gửi giá hỏi mua"}
      </button>
      <p className="text-stone-600">Đừng chuyển tiền cọc khi chưa gặp, chưa xem hàng. App không giữ tiền giùm.</p>
    </form>
  );
}
