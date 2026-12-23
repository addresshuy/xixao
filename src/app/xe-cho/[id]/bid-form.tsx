"use client";

import { Ico } from "@/components/ico";
import { startTransition, useActionState } from "react";
import { bidTrip, type HaulState } from "../actions";

/** Người có xe: "Tôi chở được", kèm giá đề nghị và lời nhắn. Gửi lại thì sửa. */
export function BidForm({ trip, price, note, editing }: { trip: string; price: string; note: string; editing: boolean }) {
  const [state, action, pending] = useActionState<HaulState, FormData>(bidTrip, null);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => action(fd));
      }}
      className="flex flex-col gap-3 rounded-3xl border-2 border-brand/30 p-4"
      aria-label="Tôi chở được"
    >
      <input type="hidden" name="trip" value={trip} />
      <h2 className="text-xl font-bold">{editing ? "Sửa giá bạn đề nghị" : "Bạn chở được chuyến này?"}</h2>
      <label className="flex flex-col gap-1">
        <span className="label">Giá bạn đề nghị</span>
        <input name="price" inputMode="decimal" className="input" defaultValue={price} placeholder="VD: 550 ngàn" />
      </label>
      <label className="flex flex-col gap-1">
        <span className="label">Nhắn chủ hàng (không bắt buộc)</span>
        <input name="note" className="input" defaultValue={note} maxLength={200} placeholder="VD: Tôi tới lúc 6 giờ, có 2 người phụ bốc" />
      </label>
      {state?.error && <p className="font-semibold text-red-700" role="alert">{state.error}</p>}
      {state?.ok && <p className="font-semibold text-brand-dark" role="status"><Ico e="✅" /> {state.ok}</p>}
      <button disabled={pending} className="min-h-14 rounded-full bg-brand text-xl font-bold text-white disabled:opacity-50">
        {pending ? "Đang gửi…" : editing ? "Gửi lại" : <><Ico e="🙋" /> Tôi chở được</>}
      </button>
    </form>
  );
}
