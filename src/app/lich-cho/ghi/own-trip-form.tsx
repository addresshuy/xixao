"use client";

import { startTransition, useState } from "react";
import { useFormAction } from "@/lib/use-form-action";
import { DateQuick } from "@/components/date-quick";
import { SlotFields } from "@/components/slot-fields";
import type { SlotItem } from "@/lib/gio";
import { formatVND, parseMoneyInput } from "@/lib/money";
import { addOwnTrip, type LichState } from "../actions";

export function OwnTripForm({ today, min, date, busy }: { today: string; min: string; date: string; busy: SlotItem[] }) {
  const [state, action, pending] = useFormAction<LichState>(addOwnTrip, null);
  const [amount, setAmount] = useState("");
  const [day, setDay] = useState(date);
  const v = parseMoneyInput(amount);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => action(fd));
      }}
      className="flex flex-col gap-5"
      aria-label="Ghi chuyến nhận ngoài app"
    >
      <label><span className="label text-lg!">Chở gì?</span><input name="goods" className="input" placeholder="Ví dụ: Lúa 2 tấn" maxLength={80} required /></label>
      <div><span className="label text-lg!">Ngày nào chở?</span><DateQuick label="Ngày chở" name="trip_date" today={today} min={min} defaultValue={date} onChange={setDay} required /></div>
      <SlotFields trip busy={busy.filter((x) => x.date === day)} />
      <label>
        <span className="label text-lg!">Giá cả chuyến</span>
        <span className="flex items-center gap-3"><input name="amount" inputMode="decimal" className="input w-40! text-2xl font-bold" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="550" /> <span className="font-semibold">ngàn đồng</span></span>
        {typeof v === "number" && v > 0 && <span className="mt-1 block text-brand-dark">Là <b>{formatVND(v)}</b></span>}
      </label>
      <p className="text-lg font-bold">Mấy ô dưới không bắt buộc</p>
      <label><span className="label">Chở cho ai?</span><input name="who" className="input" placeholder="Ví dụ: Chú Tám" maxLength={60} /></label>
      <label><span className="label">Số điện thoại</span><input name="phone" type="tel" inputMode="tel" className="input" placeholder="Để tới bữa gọi cho lẹ" /></label>
      <label><span className="label">Lấy hàng ở đâu?</span><input name="from_place" className="input" maxLength={120} /></label>
      <label><span className="label">Chở tới đâu?</span><input name="to_place" className="input" maxLength={120} /></label>
      {state?.error && <p className="font-semibold text-red-700" role="alert">{state.error}</p>}
      <button className="btn-primary" disabled={pending}>{pending ? "Đang lưu..." : "Ghi vào lịch chở"}</button>
    </form>
  );
}
