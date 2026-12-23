"use client";

import { CalendarCheck } from "lucide-react";
import { startTransition, useActionState, useState } from "react";
import { Pick } from "@/app/cho/chot/deal-form";
import { DateQuick } from "@/components/date-quick";
import { formatVND, parseMoneyInput } from "@/lib/money";
import { claimTrip, type HaulState } from "../../actions";

const TIMES = [{ v: "Buổi sáng", t: "Sáng" }, { v: "Buổi trưa", t: "Trưa" }, { v: "Buổi chiều", t: "Chiều" }] as const;
type Time = (typeof TIMES)[number]["v"];

export function ClaimForm({ trip, price, date, time, later, today }: { trip: string; price: string; date: string; time: string | null; later: boolean; today: string }) {
  const [state, action, pending] = useActionState<HaulState, FormData>(claimTrip, null);
  const [p, setP] = useState(price);
  const [t, setT] = useState<Time | null>(TIMES.find((x) => time?.toLowerCase().includes(x.t.toLowerCase()))?.v ?? null);
  const [pay, setPay] = useState<"xong" | "sau">(later ? "sau" : "xong");
  const v = parseMoneyInput(p);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => action(fd));
      }}
      className="flex flex-col gap-5"
      aria-label="Ghi giá chở"
    >
      <input type="hidden" name="trip" value={trip} />
      <label>
        <span className="label text-lg!">Giá cả chuyến</span>
        <span className="flex items-center gap-3"><input name="price" inputMode="decimal" className="input w-40! text-2xl font-bold" value={p} onChange={(e) => setP(e.target.value)} placeholder="550" required /> <span className="font-semibold">ngàn đồng</span></span>
        {typeof v === "number" && v > 0 && <span className="mt-2 block rounded-2xl bg-mint p-3 text-brand-dark">Là <b>{formatVND(v)}</b> cả chuyến.</span>}
      </label>
      <div>
        <span className="label text-lg!">Ngày nào chở?</span>
        <DateQuick label="Ngày chở" name="trip_date" today={today} min={today} defaultValue={date} required />
      </div>
      <div>
        <span className="label text-lg!">Mấy giờ tới lấy?</span>
        <Pick label="Mấy giờ tới lấy" name="trip_time" value={t} onPick={setT} options={[...TIMES]} />
      </div>
      <div>
        <span className="label text-lg!">Chủ hàng trả lúc nào?</span>
        <Pick label="Chủ hàng trả lúc nào" name="pay" value={pay} onPick={setPay} options={[{ v: "xong", t: "Giao xong trả" }, { v: "sau", t: "Trả sau" }]} />
      </div>
      {state?.error && <p className="font-semibold text-red-700" role="alert">{state.error}</p>}
      <button className="btn-primary" disabled={pending}><CalendarCheck aria-hidden className="h-6 w-6" /> {pending ? "Đang lưu..." : "Ghi vào lịch chở"}</button>
    </form>
  );
}
