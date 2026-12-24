"use client";

import { Ico } from "@/components/ico";
import { startTransition, useState, type ReactNode } from "react";
import { useFormAction } from "@/lib/use-form-action";
import { placeOrder, type OrderState } from "./actions";

export type OrderItem = { id: string; name: string; unit: string; price: number; seller: string | null; icon: string; journey: ReactNode };
const dong = (n: number) => `${Math.round(n).toLocaleString("vi-VN")}đ`;

/** Chọn số lượng từng món, điền tên + số điện thoại rồi đặt. */
export function OrderForm({ code, items, open }: { code: string; items: OrderItem[]; open: boolean }) {
  const [state, action, pending] = useFormAction<OrderState>(placeOrder, null);
  const [qty, setQty] = useState<Record<string, number>>({});
  const total = items.reduce((s, it) => s + (qty[it.id] ?? 0) * it.price, 0);
  const set = (id: string, n: number) => setQty((q) => ({ ...q, [id]: Math.max(0, Math.min(100, n)) }));

  if (state?.ok) {
    return (
      <div className="rounded-3xl bg-mint p-5 text-lg" role="status" data-testid="order-ok">
        <p className="text-xl font-extrabold text-brand-dark"><Ico e="✅" /> Đã đặt xong, cảm ơn {state.ok}!</p>
        <p>Người bán sẽ gọi hoặc nhắn bạn để chuyển khoản và hẹn ngày nhận hàng.</p>
      </div>
    );
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => action(fd));
      }}
      className="flex flex-col gap-3"
      aria-label="Đặt hàng"
    >
      <input type="hidden" name="code" value={code} />
      {items.map((it) => {
        const n = qty[it.id] ?? 0;
        return (
          <div key={it.id} className="flex flex-col gap-2 rounded-3xl border border-stone-200 bg-white p-4" data-testid="shop-item">
            <input type="hidden" name={`qty_${it.id}`} value={n} />
            <div className="flex items-start justify-between gap-2">
              <p>
                <b className="text-xl"><Ico e={it.icon} /> {it.name}</b>
                {it.seller && <span className="block text-stone-600">của {it.seller}</span>}
              </p>
              <b className="shrink-0 text-lg text-brand">{dong(it.price)}/{it.unit}</b>
            </div>
            {it.journey}
            {open && (
              <div className="flex items-center justify-end gap-3">
                <button type="button" onClick={() => set(it.id, n - 1)} aria-label={`Bớt ${it.name}`} className="h-12 w-12 rounded-full border-2 border-brand text-2xl font-bold text-brand">−</button>
                <span className="min-w-16 text-center text-xl font-bold" aria-live="polite">{n} {it.unit}</span>
                <button type="button" onClick={() => set(it.id, n + 1)} aria-label={`Thêm ${it.name}`} className="h-12 w-12 rounded-full bg-brand text-2xl font-bold text-white">+</button>
              </div>
            )}
          </div>
        );
      })}
      {open && (
        <div className="sticky bottom-2 flex flex-col gap-3 rounded-3xl border-2 border-brand bg-white p-4 shadow-lg">
          <p className="flex justify-between text-lg">
            <span>Tổng</span>
            <b data-testid="order-total">{dong(total)}</b>
          </p>
          <input name="name" aria-label="Tên của bạn" placeholder="Tên của bạn" className="min-h-12 rounded-xl border border-stone-300 px-3 text-lg" maxLength={60} required />
          <input name="phone" aria-label="Số điện thoại" placeholder="Số điện thoại" inputMode="tel" className="min-h-12 rounded-xl border border-stone-300 px-3 text-lg" required />
          {state?.error && <p className="font-semibold text-red-700" role="alert">{state.error}</p>}
          <button disabled={pending || total === 0} className="min-h-14 rounded-full bg-brand text-xl font-bold text-white disabled:opacity-50">
            {pending ? "Đang gửi…" : "Đặt hàng"}
          </button>
        </div>
      )}
    </form>
  );
}
