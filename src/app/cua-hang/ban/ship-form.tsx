"use client";

import { startTransition, useState } from "react";
import { MoneyField } from "@/components/number-field";
import { DateQuick } from "@/components/date-quick";
import { localPhone } from "@/lib/constants";
import { formatVND, type MoneyUnit } from "@/lib/money";
import type { Sale } from "@/lib/shop-sales";
import { useFormAction } from "@/lib/use-form-action";
import { paySale, saveShip, type SaleState } from "./actions";
import { ShipFields } from "./ship-fields";

const submit = (action: (fd: FormData) => void) => (e: React.FormEvent<HTMLFormElement>) => {
  e.preventDefault();
  const fd = new FormData(e.currentTarget);
  startTransition(() => action(fd));
};

export function ShipForm({ s, today }: { s: Sale; today: string }) {
  const [state, action, pending] = useFormAction<SaleState>(saveShip, null);
  return (
    <form className="flex flex-col gap-4" onSubmit={submit(action)}>
      <input type="hidden" name="sale" value={s.id} />
      <ShipFields s={s} today={today} />
      <label className="block">
        <span className="label">Số điện thoại khách</span>
        <input name="buyer_phone" className="input" inputMode="tel" maxLength={20} defaultValue={s.buyer_phone ? localPhone(s.buyer_phone) : ""} />
      </label>
      {state?.error && <p className="font-semibold text-red-700" role="alert">{state.error}</p>}
      {state?.ok && !pending && <p className="rounded-2xl bg-mint p-3 font-semibold text-brand-dark" role="status">Đã lưu.</p>}
      <button className="btn-primary" disabled={pending}>{pending ? "Đang lưu..." : "Lưu"}</button>
    </form>
  );
}

/** Khách trả thêm: điền sẵn số còn thiếu, sửa lại được. */
export function PayForm({ sale, owed, today }: { sale: string; owed: number; today: string }) {
  const big = owed >= 1e7;
  const [amount, setAmount] = useState(String(owed / (big ? 1e6 : 1e3)).replace(".", ","));
  const [unit, setUnit] = useState<MoneyUnit>(big ? "trieu" : "ngan");
  const [state, action, pending] = useFormAction<SaleState>(paySale, null);
  if (state?.ok) return <p className="rounded-2xl bg-mint p-4 text-lg font-semibold text-brand-dark" role="status">Đã ghi vào sổ thu.</p>;
  return (
    <form className="flex flex-col gap-4" onSubmit={submit(action)}>
      <input type="hidden" name="sale" value={sale} />
      <p className="text-lg">Còn thiếu <b className="text-red-700">{formatVND(owed)}</b></p>
      <MoneyField label="Khách trả" name="amount" value={amount} onChange={setAmount} unit={unit} onUnit={setUnit} />
      <DateQuick label="Ngày trả" name="on" today={today} defaultValue={today} past />
      {state?.error && <p className="font-semibold text-red-700" role="alert">{state.error}</p>}
      <button className="btn-primary" disabled={pending}>{pending ? "Đang lưu..." : "Ghi đã trả"}</button>
    </form>
  );
}
