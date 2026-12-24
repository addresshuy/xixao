"use client";

import { Ico } from "@/components/ico";
import { startTransition, useActionState, useState } from "react";
import { updatePrice, type PriceFormState } from "../actions";
import { formatKg, formatMoneyShort, formatVND, parsePriceInput } from "@/lib/money";

type Props = {
  id: string;
  cropLabel: string;
  pricePerKg: number | null;
  expectedKg: number | null;
  estimatedKg: number | null;
  priceDateLabel: string | null;
  /** Giá tham khảo quanh đây (bảng giá), để so và bấm dùng. */
  refPrice?: { price: number; note: string } | null;
  cropKey?: string;
};

const k = (n: number) => String(n / 1000).replace(".", ",");

/** Gọn: 1 dòng "giá × số ký = tổng tiền", chạm Sửa mới hiện ô nhập. */
export function PriceCard(p: Props) {
  const [price, setPrice] = useState(p.pricePerKg == null ? "" : k(p.pricePerKg));
  const [kg, setKg] = useState(p.expectedKg == null ? (p.estimatedKg != null ? String(p.estimatedKg) : "") : String(Number(p.expectedKg)));
  const [editing, setEditing] = useState(p.pricePerKg == null);
  const [state, action, pending] = useActionState<PriceFormState, FormData>(async (prev, fd) => {
    const r = await updatePrice(prev, fd);
    if (r?.ok) setEditing(false);
    return r;
  }, null);

  const priceVal = parsePriceInput(price);
  const kgVal = kg.trim() === "" ? null : Number(kg.replace(/\./g, "").replace(",", "."));
  const total = typeof priceVal === "number" && kgVal != null && Number.isFinite(kgVal) ? priceVal * kgVal : null;

  return (
    <section className="rounded-2xl bg-amber-50 p-4">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-amber-900"><Ico e="💰" /> Tiền dự kiến</p>
          <p className="text-3xl font-bold text-amber-800" aria-live="polite">{total != null ? formatMoneyShort(total) : "Chưa có giá"}</p>
          {!editing && typeof priceVal === "number" && kgVal != null && (
            <p className="text-stone-700">
              {k(priceVal)} ngàn một ký × {formatKg(kgVal)}
              {p.priceDateLabel ? `, giá ${p.priceDateLabel}` : ""}
            </p>
          )}
        </div>
        {!editing && (
          <button type="button" onClick={() => setEditing(true)} className="shrink-0 rounded-xl bg-white px-4 py-3 font-semibold border border-stone-200">
            <Ico e="✏" /> Sửa
          </button>
        )}
      </div>
      {editing && (
        <form
          className="mt-3 flex flex-col gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            startTransition(() => action(fd));
          }}
        >
          <input type="hidden" name="id" value={p.id} />
          <div className="grid grid-cols-2 gap-2">
            <label className="block">
              <span className="text-sm font-semibold">Giá {p.cropLabel.toLowerCase()} (ngàn một ký)</span>
              <input name="price" inputMode="decimal" className="input mt-1 text-center text-2xl font-bold" placeholder="10" value={price} onChange={(e) => setPrice(e.target.value)} />
            </label>
            <label className="block">
              <span className="text-sm font-semibold">Dự kiến thu (ký)</span>
              <input name="kg" inputMode="decimal" className="input mt-1 text-center text-2xl font-bold" placeholder="500" value={kg} onChange={(e) => setKg(e.target.value)} />
            </label>
          </div>
          {p.refPrice && (
            <p className="rounded-xl bg-white px-3 py-2 text-stone-700" data-testid="price-ref">
              <Ico e="💹" /> Giá quanh đây: <b>{formatVND(p.refPrice.price)} một ký</b> ({p.refPrice.note}){" "}
              <button type="button" className="font-semibold text-brand underline" onClick={() => setPrice(k(p.refPrice!.price))}>
                Dùng giá này
              </button>
            </p>
          )}
          {total != null && <p className="text-center text-stone-700">= {formatVND(total)}</p>}
          {p.estimatedKg != null && <p className="text-sm text-stone-600">Ước theo diện tích khoảng {formatKg(p.estimatedKg)}. Giá do bạn tự nhập theo giá thương lái hôm nay.</p>}
          {state?.error && <p className="font-semibold text-red-700">{state.error}</p>}
          <button className="btn-primary" disabled={pending}>
            {pending ? "Đang lưu..." : "Lưu giá"}
          </button>
        </form>
      )}
      {state?.ok && !editing && <p className="mt-1 font-semibold text-green-800"><Ico e="✅" /> Đã lưu giá</p>}
      {!editing && p.refPrice && (
        <a href={`/gia/${p.cropKey}`} className="mt-2 block text-stone-700 underline" data-testid="price-ref">
          <Ico e="💹" /> Giá quanh đây {formatVND(p.refPrice.price)} một ký ({p.refPrice.note})
        </a>
      )}
    </section>
  );
}
