"use client";

import { useState } from "react";
import { useFormAction } from "@/lib/use-form-action";
import { RELATIONS } from "@/lib/xom";
import { vouchFor } from "@/app/ap/actions";

/** "Tôi cũng biết nhà này": chọn mình biết người này thế nào, rồi xác nhận. */
export function VouchForm({ to, name, left, current }: { to: string; name: string; left: number; current: string[] | null }) {
  const [state, action, pending] = useFormAction(vouchFor, null);
  const [open, setOpen] = useState(false);
  const [sel, setSel] = useState<string[]>(current ?? ["hang_xom"]);
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="flex min-h-13 w-full items-center justify-center rounded-full border-2 border-brand bg-white px-4 text-lg font-extrabold text-brand-dark">
        {current ? "Sửa mình biết nhà này thế nào" : "Tôi cũng biết nhà này"}
      </button>
    );
  }
  return (
    <form action={action} className="flex flex-col gap-2 rounded-2xl bg-white p-3" aria-label="Mình biết nhà này thế nào">
      <input type="hidden" name="to" value={to} />
      <p className="text-lg font-extrabold text-brand">Mình biết {name} thế nào?</p>
      <p className="text-stone-600">Chọn một hay nhiều. Bà con xem hồ sơ sẽ thấy tên mình đứng ra nói.</p>
      {RELATIONS.map((r) => (
        <label key={r.value} className="flex min-h-13 cursor-pointer items-center gap-3 rounded-2xl border border-stone-200 px-3 text-lg font-bold has-[:checked]:border-brand has-[:checked]:bg-mint">
          <input
            type="checkbox"
            name="relations"
            value={r.value}
            checked={sel.includes(r.value)}
            onChange={(e) => setSel((s) => (e.target.checked ? [...s, r.value] : s.filter((x) => x !== r.value)))}
            className="h-6 w-6 accent-green-700"
          />
          {r.label}
        </label>
      ))}
      {!current && <p className="rounded-2xl bg-amber-50 p-3 text-amber-950">Mình còn xác nhận được {left} nhà nữa. Rút lại lúc nào cũng được.</p>}
      <button className="btn-primary" disabled={pending}>{pending ? "Đang lưu..." : "Xác nhận biết nhà"}</button>
      {state?.msg && <p role="status" className={state.ok ? "font-semibold text-green-800" : "font-semibold text-red-700"}>{state.msg}</p>}
    </form>
  );
}
