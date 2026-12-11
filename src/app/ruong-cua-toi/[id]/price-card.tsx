"use client";

import { startTransition, useActionState, useState } from "react";
import { updatePrice, type PriceFormState } from "../actions";
import { formatKg, formatMoneyShort, formatVND, parsePriceInput } from "@/lib/money";

type Props = {
  id: string;
  cropLabel: string;
  pricePerKg: number | null;
  priceDate: string | null;
  expectedKg: number | null;
  estimatedKg: number | null;
  priceDateLabel: string | null;
};

/** Giá hôm nay × số ký dự kiến = tổng tiền, tính ngay khi gõ. */
export function PriceCard(p: Props) {
  const [price, setPrice] = useState(p.pricePerKg == null ? "" : String(p.pricePerKg / 1000).replace(".", ","));
  const [kg, setKg] = useState(p.expectedKg == null ? "" : String(Number(p.expectedKg)));
  const [state, action, pending] = useActionState<PriceFormState, FormData>(updatePrice, null);

  const priceVal = parsePriceInput(price);
  const kgVal = kg.trim() === "" ? null : Number(kg.replace(/\./g, "").replace(",", "."));
  const total = typeof priceVal === "number" && kgVal != null && Number.isFinite(kgVal) ? priceVal * kgVal : null;

  return (
    <section className="rounded-2xl bg-white p-4 shadow-sm">
      <h2 className="text-xl font-bold">💰 Giá bán và tiền dự kiến</h2>
      <form
        className="mt-3 flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          startTransition(() => action(fd));
        }}
      >
        <input type="hidden" name="id" value={p.id} />
        <label className="block">
          <span className="font-semibold">Giá {p.cropLabel.toLowerCase()} hôm nay</span>
          <span className="mt-1 flex items-center gap-2">
            <input
              name="price"
              inputMode="decimal"
              className="input min-w-0 flex-1 text-center text-2xl font-bold"
              placeholder="10"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
            />
            <span className="shrink-0 whitespace-nowrap text-lg">ngàn đồng / ký</span>
          </span>
          {p.priceDateLabel && <span className="mt-1 block text-sm text-stone-600">Giá cập nhật {p.priceDateLabel}</span>}
        </label>
        <label className="block">
          <span className="font-semibold">Dự kiến thu được</span>
          <span className="mt-1 flex items-center gap-2">
            <input
              name="kg"
              inputMode="decimal"
              className="input min-w-0 flex-1 text-center text-2xl font-bold"
              placeholder={p.estimatedKg ? String(p.estimatedKg) : "500"}
              value={kg}
              onChange={(e) => setKg(e.target.value)}
            />
            <span className="shrink-0 whitespace-nowrap text-lg">ký (kg)</span>
          </span>
          {p.estimatedKg != null && (
            <span className="mt-1 block text-sm text-stone-600">
              Ước theo diện tích: khoảng {formatKg(p.estimatedKg)}.{" "}
              {String(p.estimatedKg) !== kg && (
                <button type="button" className="font-semibold text-green-800 underline" onClick={() => setKg(String(p.estimatedKg))}>
                  Dùng số này
                </button>
              )}
            </span>
          )}
        </label>
        <div className="rounded-2xl bg-amber-50 p-4 text-center" aria-live="polite">
          <p className="text-amber-900">Tổng tiền dự kiến</p>
          <p className="text-3xl font-bold text-amber-800">{total != null ? formatMoneyShort(total) : "—"}</p>
          {total != null && <p className="text-stone-600">{formatVND(total)}</p>}
        </div>
        {state?.error && <p className="font-semibold text-red-700">{state.error}</p>}
        {state?.ok && !pending && <p className="font-semibold text-green-800">✅ Đã lưu giá</p>}
        <button className="btn-primary" disabled={pending}>
          {pending ? "Đang lưu..." : "Lưu giá"}
        </button>
        <p className="text-sm text-stone-600">Giá do bạn tự nhập theo giá thương lái hoặc chợ hôm nay. Số ký ước tính chỉ để tham khảo.</p>
      </form>
    </section>
  );
}
