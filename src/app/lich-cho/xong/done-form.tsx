"use client";

import { Check } from "lucide-react";
import { startTransition, useState } from "react";
import { useFormAction } from "@/lib/use-form-action";
import { Pick } from "@/app/cho/chot/deal-form";
import { formatVND, parseMoneyInput } from "@/lib/money";
import { saveDone, type LichState } from "../actions";

const n = (s: string) => {
  const v = parseMoneyInput(s);
  return typeof v === "number" ? v : 0;
};

export function DoneForm({ kind, id, amount, fuel, helper, paid }: { kind: "app" | "own"; id: string; amount: number | null; fuel: string; helper: string; paid: "1" | "0" | null }) {
  const [state, action, pending] = useFormAction<LichState>(saveDone, null);
  const [f, setF] = useState(fuel);
  const [h, setH] = useState(helper);
  const [a, setA] = useState("");
  const [p, setP] = useState(paid);
  const total = amount ?? n(a);
  const left = total - n(f) - n(h);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => action(fd));
      }}
      className="flex flex-col gap-5"
      aria-label="Đã giao xong"
    >
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="id" value={id} />
      {kind === "own" && amount == null && (
        <label><span className="label text-lg!">Tiền chở bao nhiêu?</span><span className="flex items-center gap-3"><input name="amount" inputMode="decimal" className="input w-40! text-2xl font-bold" value={a} onChange={(e) => setA(e.target.value)} required /> ngàn đồng</span></label>
      )}
      <div>
        <span className="label text-lg!">Nhận tiền chưa?</span>
        <Pick label="Nhận tiền chưa" name="paid" value={p} onPick={setP} options={[{ v: "1", t: "Nhận đủ rồi" }, { v: "0", t: "Chưa trả" }]} />
      </div>
      <div>
        <span className="label text-lg!">Tốn bao nhiêu?</span>
        <div className="grid grid-cols-2 gap-3">
          <label><span className="label">Xăng dầu</span><span className="flex items-center gap-2"><input name="fuel" inputMode="decimal" className="input min-w-0 px-3! text-xl font-bold" value={f} onChange={(e) => setF(e.target.value)} placeholder="0" /> ngàn</span></label>
          <label><span className="label">Người phụ</span><span className="flex items-center gap-2"><input name="helper" inputMode="decimal" className="input min-w-0 px-3! text-xl font-bold" value={h} onChange={(e) => setH(e.target.value)} placeholder="0" /> ngàn</span></label>
        </div>
      </div>
      {total > 0 && <p className={`rounded-2xl p-3 ${left < 0 ? "bg-red-50 text-red-800" : "bg-mint text-brand-dark"}`} data-testid="trip-profit">Chuyến này {left < 0 ? "lỗ" : "còn lời"} <b>{formatVND(Math.abs(left))}</b>.</p>}
      <p className="text-stone-600">Tiền xăng, người phụ và lời chỉ mình bạn thấy.</p>
      {state?.error && <p className="font-semibold text-red-700" role="alert">{state.error}</p>}
      <button className="btn-primary" disabled={pending || !p}><Check aria-hidden className="h-6 w-6" /> {pending ? "Đang lưu..." : "Ghi vào sổ"}</button>
    </form>
  );
}
