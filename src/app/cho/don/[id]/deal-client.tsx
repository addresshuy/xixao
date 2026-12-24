"use client";

import { Check, Pencil } from "lucide-react";
import { startTransition, useState } from "react";
import { useFormAction } from "@/lib/use-form-action";
import { formatMoneyShort, formatVND, parseMillions, parseMoneyInput } from "@/lib/money";
import { confirmOtherAmount, dealAct, saveCosts, type DealState } from "../actions";

/** "Số tiền khác": người nhận gõ số thật. */
export function OtherAmount({ id }: { id: string }) {
  const [open, setOpen] = useState(false);
  const [raw, setRaw] = useState("");
  const [state, action, pending] = useFormAction<DealState>(confirmOtherAmount, null);
  const v = parseMillions(raw);
  if (!open) return <button type="button" onClick={() => setOpen(true)} className="btn-soft w-full"><Pencil aria-hidden className="h-6 w-6" /> Số tiền khác</button>;
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => action(fd));
      }}
      className="flex flex-col gap-2 rounded-2xl border border-stone-300 bg-white p-3"
    >
      <input type="hidden" name="id" value={id} />
      <label className="font-semibold" htmlFor="other-amount">Bạn nhận được bao nhiêu?</label>
      <span className="flex items-center gap-3"><input id="other-amount" name="amount" inputMode="decimal" autoFocus className="input w-36! text-2xl font-bold" value={raw} onChange={(e) => setRaw(e.target.value)} placeholder="4,5" /> triệu đồng</span>
      {typeof v === "number" && v > 0 && <p className="text-brand-dark">Là <b>{formatVND(v)}</b></p>}
      {state?.error && <p className="font-semibold text-red-700" role="alert">{state.error}</p>}
      <button className="btn-primary" disabled={pending}>Ghi số này</button>
    </form>
  );
}

/** "Có bao chưa đúng": ghi bao số mấy, bên kia được báo để coi lại. */
export function WrongBag({ id, unit }: { id: string; unit: string }) {
  const [open, setOpen] = useState(false);
  const [n, setN] = useState("");
  if (!open) return <button type="button" onClick={() => setOpen(true)} className="btn-line w-full text-stone-700!"><Pencil aria-hidden className="h-6 w-6" /> Có {unit.toLowerCase()} chưa đúng</button>;
  return (
    <form action={dealAct} className="flex flex-col gap-2 rounded-2xl border border-stone-300 bg-white p-3">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="act" value="can-sai" />
      <input type="hidden" name="note" value={n ? `${unit} ${n} chưa đúng, coi lại giúp.` : "Số ký chưa đúng, coi lại giúp."} />
      <label className="flex items-center gap-3 font-semibold">{unit} số mấy? <input inputMode="numeric" autoFocus className="input w-28! text-center text-2xl font-bold" value={n} onChange={(e) => setN(e.target.value.replace(/\D/g, "").slice(0, 4))} /></label>
      <p className="text-stone-600">Không nhớ số mấy thì để trống.</p>
      <button className="btn-primary">Báo để coi lại</button>
    </form>
  );
}

/** Tiền xe, bốc xếp của lô này và vốn một ký: chỉ thương lái thấy. */
export function CostForm({ id, total, kg, xe, boc }: { id: string; total: number; kg: number; xe: number; boc: number }) {
  const [a, setA] = useState(xe ? String(xe / 1000).replace(".", ",") : "");
  const [b, setB] = useState(boc ? String(boc / 1000).replace(".", ",") : "");
  const [state, action, pending] = useFormAction<DealState>(saveCosts, null);
  const n = (s: string) => {
    const v = parseMoneyInput(s);
    return typeof v === "number" ? v : 0;
  };
  const cost = total + n(a) + n(b);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => action(fd));
      }}
      className="card flex flex-col gap-3"
      data-testid="cost-form"
    >
      <h2 className="text-xl font-bold">Tiền xe, xăng, bốc xếp</h2>
      <input type="hidden" name="offer_id" value={id} />
      <div className="grid grid-cols-2 gap-3">
        <label><span className="label">Xe, xăng</span><span className="flex items-center gap-2"><input name="xe_cho" inputMode="decimal" className="input min-w-0 px-3! text-xl font-bold" value={a} onChange={(e) => setA(e.target.value)} placeholder="0" /> ngàn</span></label>
        <label><span className="label">Bốc xếp</span><span className="flex items-center gap-2"><input name="boc_xep" inputMode="decimal" className="input min-w-0 px-3! text-xl font-bold" value={b} onChange={(e) => setB(e.target.value)} placeholder="0" /> ngàn</span></label>
      </div>
      <p className="rounded-2xl bg-mint p-3 text-brand-dark">
        Vốn lô này <b>{formatMoneyShort(cost)}</b>{kg > 0 && <>, tính ra <b>{formatVND(cost / kg)}</b> một ký. Bán cao hơn mới có lời.</>}
      </p>
      {state?.error && <p className="font-semibold text-red-700" role="alert">{state.error}</p>}
      {state?.ok && <p className="font-semibold text-brand-dark" role="status">{state.ok}</p>}
      <button className="btn-soft" disabled={pending}><Check aria-hidden className="h-6 w-6" /> {pending ? "Đang lưu..." : "Ghi vào sổ"}</button>
      <p className="text-stone-600">Tiền xe, bốc xếp và vốn chỉ mình bạn thấy.</p>
    </form>
  );
}
