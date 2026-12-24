"use client";

import { Ico } from "@/components/ico";
import { startTransition } from "react";
import { useFormAction } from "@/lib/use-form-action";
import { COST_KINDS } from "@/lib/costs";
import { addCost, contribute, type FamilyState } from "./actions";

const Msg = ({ s }: { s: FamilyState }) =>
  s?.error ? (
    <p className="font-semibold text-red-700" role="alert">{s.error}</p>
  ) : s?.ok ? (
    <p className="rounded-xl bg-mint p-2 font-semibold text-brand-dark" role="status">{s.ok}</p>
  ) : null;

/** Con góp tiền cho nhà: app chỉ ghi lại, tiền chuyển khoản bên ngoài. */
export function ContributeForm({ parent }: { parent: string }) {
  const [state, action, pending] = useFormAction<FamilyState>(contribute, null);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => action(fd));
      }}
      className="flex flex-col gap-3 rounded-3xl border-2 border-brand p-4"
      aria-label="Góp tiền cho nhà"
    >
      <p className="text-lg font-bold"><Ico e="💚" /> Góp tiền cho nhà</p>
      <input type="hidden" name="parent" value={parent} />
      <label className="flex items-center gap-2">
        <span className="flex-1">Số tiền</span>
        <input name="amount" inputMode="decimal" placeholder="2tr" className="input w-40 text-right text-xl font-bold" aria-label="Số tiền góp" />
      </label>
      <input name="note" maxLength={80} placeholder="Cho việc gì? VD: thuê máy gặt" className="input" aria-label="Góp cho việc gì" />
      <p className="text-sm text-stone-600">App chỉ ghi vào sổ thu chi của nhà và báo ba mẹ. Tiền bạn chuyển khoản như mọi khi.</p>
      <Msg s={state} />
      <button disabled={pending} className="min-h-12 rounded-2xl bg-brand text-lg font-bold text-white disabled:opacity-50">{pending ? "Đang ghi..." : "Ghi lại và báo ba mẹ"}</button>
    </form>
  );
}

/** Con được sửa: ghi khoản chi giùm cho thửa. */
export function CostForm({ plots }: { plots: { id: string; name: string }[] }) {
  const [state, action, pending] = useFormAction<FamilyState>(addCost, null);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => action(fd));
      }}
      className="flex flex-col gap-2 rounded-3xl bg-stone-50 p-4"
      aria-label="Ghi chi giùm"
    >
      <p className="text-lg font-bold"><Ico e="🧾" /> Ghi khoản chi giùm ba mẹ</p>
      <select name="plot" className="input" aria-label="Thửa">
        {plots.map((p) => (
          <option key={p.id} value={p.id}>{p.name}</option>
        ))}
      </select>
      <select name="kind" className="input" aria-label="Loại chi">
        {COST_KINDS.map((k) => (
          <option key={k.value} value={k.value}>{k.icon} {k.label}</option>
        ))}
      </select>
      <input name="amount" inputMode="decimal" placeholder="Số tiền, VD: 350 (ngàn)" className="input" aria-label="Số tiền chi" />
      <input name="note" maxLength={80} placeholder="Ghi chú" className="input" aria-label="Ghi chú chi" />
      <Msg s={state} />
      <button disabled={pending} className="min-h-12 rounded-2xl bg-stone-800 font-bold text-white disabled:opacity-50">Ghi chi</button>
    </form>
  );
}
