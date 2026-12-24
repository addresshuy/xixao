"use client";

import { Ico } from "@/components/ico";
import { startTransition, useState } from "react";
import { DateQuick } from "@/components/date-quick";
import { MoneyField, NumberField } from "@/components/number-field";
import type { MoneyUnit } from "@/lib/money";
import { norm } from "@/lib/pests";
import { vnd } from "@/lib/prices";
import { useFormAction } from "@/lib/use-form-action";
import { addSale, type SaleState } from "./actions";

export type SaleItem = { id: string; name: string; pack: string | null; price: number | null };

/** Ghi bán một món: chọn món, gõ số lượng, app tính tiền theo giá đang đăng, sửa lại được. */
export function SaleForm({ items, today }: { items: SaleItem[]; today: string }) {
  const [item, setItem] = useState<SaleItem | null>(null);
  const [q, setQ] = useState("");
  const [qty, setQty] = useState("1");
  const [amount, setAmount] = useState("");
  const [unit, setUnit] = useState<MoneyUnit>("ngan");
  const [state, action, pending] = useFormAction<SaleState>(async (prev, fd) => {
    const r = await addSale(prev, fd);
    if (r?.ok) {
      setItem(null);
      setQ("");
    }
    return r;
  }, null);
  const fill = (p: SaleItem, n: string) => {
    const k = Number(n.trim().replace(",", "."));
    if (p.price == null || !(k > 0)) return setAmount("");
    const total = Math.round(p.price * k);
    const big = total >= 1e7;
    setUnit(big ? "trieu" : "ngan");
    setAmount(String(total / (big ? 1e6 : 1e3)).replace(".", ","));
  };
  const found = items.filter((p) => norm(`${p.name} ${p.pack ?? ""}`).includes(norm(q)));

  if (!item) {
    return (
      <div className="flex flex-col gap-3">
        {state?.ok && <p className="rounded-2xl bg-mint p-3 font-semibold text-brand-dark" role="status"><Ico e="✅" /> Đã ghi vào sổ. Bán thêm món nào thì chọn tiếp.</p>}
        {items.length > 6 && <input className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Gõ tên món" aria-label="Tìm món đã bán" />}
        <ul className="flex flex-col gap-2">
          {found.slice(0, 8).map((p) => (
            <li key={p.id}>
              <button type="button" className="flex min-h-14 w-full items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-white px-4 py-2 text-left"
                onClick={() => { setItem(p); setQty("1"); fill(p, "1"); }}>
                <span><b className="block leading-tight">{p.name}</b>{p.pack && <span className="text-stone-700">{p.pack}</span>}</span>
                <span className="shrink-0 font-semibold">{p.price != null ? vnd(p.price) : ""}</span>
              </button>
            </li>
          ))}
        </ul>
        {found.length > 8 && <p className="text-stone-700">Còn {found.length - 8} món nữa, gõ tên để tìm.</p>}
        {!found.length && <p className="text-stone-700">Không thấy món này trong cửa hàng.</p>}
      </div>
    );
  }
  return (
    <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); const fd = new FormData(e.currentTarget); startTransition(() => action(fd)); }}>
      <input type="hidden" name="product" value={item.id} />
      <div className="flex items-center justify-between gap-3 rounded-2xl bg-mint p-4">
        <span><b className="block text-lg leading-tight">{item.name}</b>{item.pack}</span>
        <button type="button" className="min-h-11 shrink-0 font-semibold text-brand underline" onClick={() => setItem(null)}>Đổi món</button>
      </div>
      <NumberField label="Bán mấy cái, mấy bao?" name="qty" value={qty} onChange={(v) => { setQty(v); fill(item, v); }} unit="" placeholder="1" />
      <MoneyField label="Thu được" name="amount" value={amount} onChange={setAmount} unit={unit} onUnit={setUnit} placeholder="610" />
      <label className="block">
        <span className="label">Bán cho ai (không bắt buộc)</span>
        <input name="who" className="input" maxLength={60} />
      </label>
      <DateQuick label="Ngày bán" name="spent_on" today={today} defaultValue={today} past />
      {state?.error && <p className="font-semibold text-red-700" role="alert">{state.error}</p>}
      <button className="btn-primary" disabled={pending}>{pending ? "Đang lưu..." : "Ghi vào sổ"}</button>
    </form>
  );
}
