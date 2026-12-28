"use client";

import { Check } from "lucide-react";
import { startTransition, useState } from "react";
import { Ico } from "@/components/ico";
import { BUY_KINDS, buyKind } from "@/lib/retail";
import { useFormAction } from "@/lib/use-form-action";
import { saveBuyPlace, type PlaceState } from "./actions";

export function PlaceForm({ kind, place, hours, market }: { kind: string | null; place: string; hours: string; market: string }) {
  const [k, setK] = useState(kind);
  const [state, action, pending] = useFormAction<PlaceState>(saveBuyPlace, null);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => action(fd));
      }}
      className="flex flex-col gap-5"
      aria-label="Nơi thu mua"
    >
      <div className="grid grid-cols-2 gap-3" role="group" aria-label="Mua hàng cho nơi nào">
        {BUY_KINDS.map((x) => (
          <button
            key={x.value}
            type="button"
            aria-pressed={k === x.value}
            onClick={() => setK(x.value)}
            className={`flex min-h-28 flex-col items-center justify-center gap-1 rounded-2xl border p-3 text-center leading-tight ${k === x.value ? "border-brand bg-brand text-white" : "border-stone-300 bg-white"}`}
          >
            <span className="text-3xl" aria-hidden><Ico e={x.icon} /></span>
            <b className="text-lg leading-tight">{x.label}</b>
            <span className="text-sm">{x.sub}</span>
          </button>
        ))}
        <input type="hidden" name="buy_kind" value={k ?? ""} />
      </div>
      {k === "thuong_lai" && (
        <label className="rounded-2xl border border-amber-300 bg-amber-50 p-4">
          <span className="label text-lg!">Bạn bán hàng cho chợ đầu mối nào?</span>
          <input name="buy_market" className="input" defaultValue={market} placeholder="Ví dụ: Chợ đầu mối Bình Minh" maxLength={120} required />
          <span className="mt-2 block">Mục này chỉ dành cho người mua nhiều, giao hàng cho chợ đầu mối. Nông dân thấy bạn bán cho chợ nào.</span>
        </label>
      )}
      {k && (
        <>
          <label>
            <span className="label text-lg!">Nhận hàng ở đâu?</span>
            <input name="receive_place" className="input" defaultValue={place} placeholder={buyKind(k)?.place} maxLength={120} />
          </label>
          <label>
            <span className="label text-lg!">Nhận hàng giờ nào? (không bắt buộc)</span>
            <input name="receive_hours" className="input" defaultValue={hours} placeholder="Ví dụ: 2 giờ tới 5 giờ sáng" maxLength={60} />
          </label>
          <p className="rounded-2xl bg-mint p-3 text-brand-dark">Chủ ruộng và người chở thấy chỗ nhận, giờ nhận này để đưa hàng tới đúng lúc.</p>
        </>
      )}
      {state?.error && <p className="font-semibold text-red-700" role="alert">{state.error}</p>}
      <button className="btn-primary" disabled={pending || !k}><Check aria-hidden className="h-6 w-6" /> {pending ? "Đang lưu..." : "Lưu lại"}</button>
    </form>
  );
}
