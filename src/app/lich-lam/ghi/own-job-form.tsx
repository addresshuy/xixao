"use client";

import { startTransition, useState } from "react";
import { useFormAction } from "@/lib/use-form-action";
import { DateQuick } from "@/components/date-quick";
import { SlotFields } from "@/components/slot-fields";
import type { SlotItem } from "@/lib/gio";
import { formatVND, parseMoneyInput } from "@/lib/money";
import { addOwnJob, type OwnState } from "../actions";

/** Ghi nhanh một việc hẹn ngoài app: ngày, việc gì là đủ; cho ai, số điện thoại, tiền công thì tuỳ. */
export function OwnJobForm({ today, min, date, busy }: { today: string; min: string; date: string; busy: SlotItem[] }) {
  const [state, action, pending] = useFormAction<OwnState>(addOwnJob, null);
  const [day, setDay] = useState(date);
  const [amount, setAmount] = useState("");
  const money = parseMoneyInput(amount);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => action(fd));
      }}
      className="flex flex-col gap-5"
      aria-label="Ghi việc hẹn ngoài app"
    >
      <div>
        <span className="label">Ngày nào làm?</span>
        <DateQuick label="Ngày làm" name="work_date" today={today} min={min} defaultValue={date} onChange={setDay} required />
      </div>
      <SlotFields busy={busy.filter((x) => x.date === day)} />
      <label>
        <span className="label">Làm việc gì?</span>
        <input name="title" className="input" placeholder="Ví dụ: Gặt lúa" maxLength={80} required />
      </label>
      <label>
        <span className="label">Làm cho ai? (không bắt buộc)</span>
        <input name="who" className="input" placeholder="Ví dụ: Chú Tám" maxLength={60} />
      </label>
      <label>
        <span className="label">Số điện thoại người đó (không bắt buộc)</span>
        <input name="phone" type="tel" inputMode="tel" className="input" placeholder="Để tới bữa gọi cho lẹ" />
      </label>
      <label>
        <span className="label">Ở đâu? (không bắt buộc)</span>
        <input name="place" className="input" placeholder="Ví dụ: Ruộng sau chợ" maxLength={120} />
      </label>
      <label>
        <span className="label">Tiền công (không bắt buộc)</span>
        <span className="flex items-center gap-2">
          <input name="amount" inputMode="decimal" className="input text-2xl font-bold" placeholder="300" value={amount} onChange={(e) => setAmount(e.target.value)} />
          <span className="shrink-0 text-lg font-semibold">ngàn đồng</span>
        </span>
        {typeof money === "number" && <span className="mt-1 block text-brand-dark">Là <b>{formatVND(money)}</b></span>}
      </label>
      {state?.error && <p className="font-semibold text-red-700" role="alert">{state.error}</p>}
      <button className="btn-primary" disabled={pending}>{pending ? "Đang lưu..." : "Ghi vào lịch"}</button>
    </form>
  );
}
