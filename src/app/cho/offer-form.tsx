"use client";

import { Ico } from "@/components/ico";
import { useFormAction } from "@/lib/use-form-action";
import { DateQuick } from "@/components/date-quick";
import { makeOffer, offerToRequest, type OfferState } from "./actions";
import { PriceInput, QtyInput } from "./form-parts";

/**
 * Gửi đề nghị: thương lái "Hỏi mua" một tin bán, hoặc chủ ruộng "Tôi có hàng" cho tin cần mua.
 * Đã có đề nghị đang chờ thì gửi lại là sửa đề nghị đó.
 */
export function OfferForm({
  mode,
  targetId,
  defaultPrice,
  defaultQtyKg,
  defaultDate,
  today,
  editing,
}: {
  mode: "buy" | "sell";
  targetId: string;
  defaultPrice: number | null;
  defaultQtyKg: number;
  defaultDate: string;
  today: string;
  editing: boolean;
}) {
  const [state, action, pending] = useFormAction<OfferState>(mode === "buy" ? makeOffer : offerToRequest, null);
  const ton = defaultQtyKg >= 1000;
  return (
    <form action={action} className="card flex flex-col gap-4 border-2 border-brand">
      <h2 className="text-xl font-bold">{mode === "buy" ? <><Ico e="💰" /> Hỏi mua: gửi giá cho chủ ruộng</> : <><Ico e="🧺" /> Tôi có hàng: gửi giá cho thương lái</>}</h2>
      <input type="hidden" name={mode === "buy" ? "listing_id" : "request_id"} value={targetId} />
      <PriceInput name="price" label={mode === "buy" ? "Giá bạn trả" : "Giá bạn bán"} defaultValue={defaultPrice} />
      <QtyInput label={mode === "buy" ? "Mua bao nhiêu?" : "Bạn có bao nhiêu?"} defaultValue={ton ? String(Math.round(defaultQtyKg / 100) / 10).replace(".", ",") : Math.round(defaultQtyKg)} defaultTon={ton} />
      <div>
        <label className="label" htmlFor="pickup_date">{mode === "buy" ? "Ngày tới lấy hàng" : "Ngày có hàng"}</label>
        <DateQuick label={mode === "buy" ? "Ngày tới lấy hàng" : "Ngày có hàng"} id="pickup_date" name="pickup_date" today={today} defaultValue={defaultDate} required />
      </div>
      <div>
        <label className="label" htmlFor="terms">Thoả thuận chất lượng, cách trả tiền</label>
        <textarea
          id="terms"
          name="terms"
          rows={3}
          maxLength={500}
          className="input"
          placeholder={mode === "buy" ? "Ví dụ: độ ẩm dưới 17%, hàng dập trừ ký, trả tiền mặt khi cân" : "Ví dụ: hàng loại 1, có giấy VietGAP, cân tại ruộng"}
        />
      </div>
      {state?.msg && <p className={state.ok ? "font-semibold text-green-800" : "font-semibold text-red-700"}>{state.msg}</p>}
      <button className="btn-primary" disabled={pending}>
        {pending ? "Đang gửi..." : editing ? "Sửa đề nghị" : mode === "buy" ? "Gửi giá hỏi mua" : "Báo có hàng"}
      </button>
      <p className="text-stone-600">Đừng chuyển tiền cọc khi chưa gặp, chưa xem hàng. App không giữ tiền giùm.</p>
    </form>
  );
}
