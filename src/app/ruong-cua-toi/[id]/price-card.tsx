"use client";

import { Ico } from "@/components/ico";
import { startTransition, useState } from "react";
import { NumberField, readMoney } from "@/components/number-field";
import { useFormAction } from "@/lib/use-form-action";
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

const num = (s: string) => (s.trim() === "" ? null : Number(s.replace(/\./g, "").replace(",", ".")));
const show = (n: number) => String(Math.round(n * 1000) / 1000).replace(".", ",");
const UNITS = [
  { value: "kg", label: "Kg", kg: 1 },
  { value: "tan", label: "Tấn", kg: 1000 },
] as const;

/** Gọn: 1 dòng "giá × số ký = tổng tiền", chạm Sửa mới hiện ô nhập. */
export function PriceCard(p: Props) {
  const [price, setPrice] = useState(p.pricePerKg == null ? "" : k(p.pricePerKg));
  const firstKg = p.expectedKg ?? p.estimatedKg;
  // Từ 1 tấn trở lên thì mở sẵn theo tấn cho dễ đọc
  const [unit, setUnit] = useState<(typeof UNITS)[number]>(firstKg != null && Number(firstKg) >= 1000 ? UNITS[1] : UNITS[0]);
  const [qty, setQty] = useState(firstKg == null ? "" : show(Number(firstKg) / unit.kg));
  const [empty, setEmpty] = useState(false);
  const [editing, setEditing] = useState(p.pricePerKg == null);
  const [state, action, pending] = useFormAction<PriceFormState>(async (prev, fd) => {
    const r = await updatePrice(prev, fd);
    if (r?.ok) setEditing(false);
    return r;
  }, null);

  const priceVal = parsePriceInput(price);
  const qtyVal = num(qty);
  const kgVal = qtyVal == null ? null : qtyVal * unit.kg;
  const changeUnit = (u: (typeof UNITS)[number]) => {
    if (kgVal != null && Number.isFinite(kgVal)) setQty(show(kgVal / u.kg));
    setUnit(u);
  };
  const total = typeof priceVal === "number" && kgVal != null && Number.isFinite(kgVal) ? priceVal * kgVal : null;

  return (
    <section className="rounded-2xl bg-amber-50 p-4">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          {editing ? (
            <p className="text-2xl leading-tight font-bold text-amber-800">{p.pricePerKg == null ? "Chưa có giá bán" : "Giá bán"} {p.cropLabel}</p>
          ) : (
            <>
              <p className="text-amber-900"><Ico e="💰" /> Thu dự kiến</p>
              <p className="text-3xl font-bold text-amber-800">{total != null ? formatMoneyShort(total) : typeof priceVal === "number" ? "Chưa ghi số ký" : `Chưa có giá bán ${p.cropLabel}`}</p>
            </>
          )}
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
            // Chưa ghi gì thì nhắc, trừ khi đang muốn xoá giá cũ
            const nothing = !price.trim() && p.pricePerKg == null;
            setEmpty(nothing);
            if (nothing) return;
            startTransition(() => action(fd));
          }}
        >
          <input type="hidden" name="id" value={p.id} />
          <NumberField
            label="Giá bán"
            name="price"
            value={price}
            onChange={(v) => {
              setPrice(v);
              setEmpty(false);
            }}
            unit={/^\d{4,}$/.test(price.replace(/[.\s]/g, "")) ? "đồng / Kg" : "ngàn / Kg"}
            placeholder="10"
            bad={empty || priceVal === "invalid"}
            read={empty ? "Bạn chưa ghi giá bán." : priceVal === "invalid" ? "Chỉ gõ số thôi, ví dụ 10." : priceVal == null ? "Ví dụ gõ 10 là 10.000 đồng một Kg." : `${readMoney(priceVal)} một Kg`}
          />
          <NumberField
            label="Dự kiến thu"
            value={qty}
            onChange={setQty}
            units={UNITS}
            unitValue={unit.value}
            onUnit={(v) => changeUnit(UNITS.find((u) => u.value === v)!)}
            placeholder={unit.kg === 1 ? "500" : "2"}
            bad={kgVal != null && !Number.isFinite(kgVal)}
            read={kgVal == null ? "Gõ số rồi chọn Kg hay Tấn." : !Number.isFinite(kgVal) ? "Chỉ gõ số thôi, ví dụ 500." : unit.kg === 1 ? (kgVal >= 1000 ? `= ${formatKg(kgVal)}` : `= ${show(kgVal)} Kg`) : `= ${Math.round(kgVal).toLocaleString("vi-VN")} Kg`}
          />
          <input type="hidden" name="kg" value={kgVal == null ? "" : Number.isFinite(kgVal) ? show(kgVal) : qty} />
          <div className="rounded-xl bg-white px-4 py-3" aria-live="polite" data-testid="expected-income">
            <p className="flex flex-wrap items-baseline justify-between gap-x-3">
              <span className="font-semibold">Thu dự kiến</span>
              <b className="text-2xl text-amber-800">{total != null ? formatMoneyShort(total) : "chưa tính được"}</b>
            </p>
            {total != null && typeof priceVal === "number" && <p className="text-stone-600">{formatVND(priceVal)} × {Math.round(kgVal!).toLocaleString("vi-VN")} Kg</p>}
          </div>
          {p.refPrice && (
            <p className="rounded-xl bg-white px-3 py-2 text-stone-700" data-testid="price-ref">
              <Ico e="💹" /> Giá quanh đây: <b>{formatVND(p.refPrice.price)} một ký</b> ({p.refPrice.note}){" "}
              <button type="button" className="font-semibold text-brand underline" onClick={() => setPrice(k(p.refPrice!.price))}>
                Dùng giá này
              </button>
            </p>
          )}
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
