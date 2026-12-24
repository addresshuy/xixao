"use client";

import { Ico } from "@/components/ico";
import { useState } from "react";
import { useFormAction } from "@/lib/use-form-action";
import { reportInputPrice, type FormState } from "../actions";

/** Báo giá món đang xem: gõ giá 1 gói / chai / bao và đại lý đã mua. */
export function InputReportForm({ item, label, unit }: { item: string; label: string; unit: string }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useFormAction<FormState>(reportInputPrice, null);
  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)} className="btn-primary">
        <Ico e="📣" /> Báo giá tôi vừa mua
      </button>
    );
  return (
    <form action={action} className="flex flex-col gap-3 rounded-2xl border-2 border-brand bg-white p-4" data-testid="input-report">
      <input type="hidden" name="item" value={item} />
      <p className="text-lg font-bold">Báo giá {label}</p>
      <label>
        <span className="label">Giá 1 {unit} (VD 28 = 28 ngàn)</span>
        <input name="price" inputMode="decimal" required placeholder="VD 28" className="input" autoFocus />
      </label>
      <label>
        <span className="label">Mua ở đại lý nào (không bắt buộc)</span>
        <input name="shop" maxLength={80} placeholder="VD Đại lý Ba Tư, chợ Tân Hòa" className="input" />
      </label>
      {state?.error && <p className="rounded-xl bg-red-50 p-3 font-semibold text-red-800" role="alert">{state.error}</p>}
      <div className="grid grid-cols-3 gap-2">
        <button type="button" onClick={() => setOpen(false)} className="btn-soft col-span-1">Thôi</button>
        <button disabled={pending} className="btn-primary col-span-2">{pending ? "Đang gửi…" : "Gửi giá"}</button>
      </div>
    </form>
  );
}
