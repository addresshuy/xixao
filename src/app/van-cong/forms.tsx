"use client";

import { DateQuick } from "@/components/date-quick";
import { todayVN } from "@/lib/constants";
import { useActionState, useState } from "react";
import { addSwap, notifyGroup, setTurn, type SwapState } from "./actions";

const Msg = ({ s }: { s: SwapState }) =>
  s?.msg ? <p role="status" className={s.ok ? "font-semibold text-green-800" : "font-semibold text-red-700"}>{s.msg}</p> : null;

/** Ghi tay: ai làm cho ai, mấy công. */
export function AddSwapForm({ people }: { people: { id: string; name: string }[] }) {
  const [state, action, pending] = useActionState<SwapState, FormData>(addSwap, null);
  const [dir, setDir] = useState("ho_lam");
  return (
    <form action={action} className="flex flex-col gap-3" aria-label="Ghi công">
      <label className="flex flex-col gap-1">
        <span className="label">Với ai?</span>
        <select name="other" className="input" required defaultValue="">
          <option value="" disabled>Chọn bà con trong ấp</option>
          {people.map((p) => (
            <option key={p.id} value={p.id}>{p.name}</option>
          ))}
        </select>
      </label>
      <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Ai làm cho ai">
        {[
          { v: "ho_lam", l: "Họ làm cho mình", s: "mình nợ công" },
          { v: "minh_lam", l: "Mình làm cho họ", s: "họ nợ mình" },
        ].map((o) => (
          <label key={o.v} className="flex min-h-16 cursor-pointer flex-col items-center justify-center rounded-2xl border border-stone-200 p-2 text-center has-[:checked]:border-brand has-[:checked]:bg-mint">
            <input type="radio" name="dir" value={o.v} checked={dir === o.v} onChange={() => setDir(o.v)} className="sr-only" />
            <b>{o.l}</b>
            <span className="text-sm text-stone-600">{o.s}</span>
          </label>
        ))}
      </div>
      <div className="flex gap-2">
        <label className="flex w-28 flex-col gap-1">
          <span className="label">Mấy công</span>
          <input name="days" inputMode="decimal" defaultValue="1" className="input text-center text-xl font-bold" required />
        </label>
        <label className="flex flex-1 flex-col gap-1">
          <span className="label">Làm việc gì</span>
          <input name="task" className="input" placeholder="Cấy, gặt, làm cỏ..." maxLength={80} />
        </label>
      </div>
      <button className="btn-primary" disabled={pending}>{pending ? "Đang ghi..." : "Ghi vào sổ"}</button>
      <Msg s={state} />
    </form>
  );
}

/** Trả tiền thay công cho người mình đang nợ (người kia xác nhận thì ghi vào Sổ thu chi hai bên). */
export function PayForm({ other, days, wage }: { other: string; days: number; wage: number | null }) {
  const [state, action, pending] = useActionState<SwapState, FormData>(addSwap, null);
  const [d, setD] = useState(String(days).replace(".", ","));
  const n = Number(d.replace(",", "."));
  const suggest = wage && n > 0 ? Math.round((wage * n) / 1000) : null;
  return (
    <form action={action} className="mt-2 flex flex-col gap-2 rounded-2xl bg-amber-50 p-3" aria-label="Trả tiền thay công">
      <input type="hidden" name="other" value={other} />
      <input type="hidden" name="dir" value="tra_tien" />
      <div className="flex gap-2">
        <label className="flex w-24 flex-col gap-1">
          <span className="font-semibold">Mấy công</span>
          <input name="days" value={d} onChange={(e) => setD(e.target.value)} inputMode="decimal" className="input text-center font-bold" />
        </label>
        <label className="flex flex-1 flex-col gap-1">
          <span className="font-semibold">Đã trả (ngàn)</span>
          <input name="amount" inputMode="decimal" defaultValue={suggest ?? ""} key={suggest ?? 0} className="input font-bold" placeholder="250" />
        </label>
      </div>
      {wage && <p className="text-sm text-stone-700">Giá công quanh đây khoảng {wage.toLocaleString("vi-VN")}đ / ngày.</p>}
      <button className="btn-primary" disabled={pending}>{pending ? "Đang ghi..." : "Ghi đã trả tiền"}</button>
      <Msg s={state} />
    </form>
  );
}

/** Một dòng lịch trong nhóm: ngày làm ruộng nhà này, mấy công đất. */
export function TurnForm({ group, user, date, cong, note, min }: { group: string; user: string; date: string | null; cong: number | null; note: string | null; min: string }) {
  const [state, action, pending] = useActionState<SwapState, FormData>(setTurn, null);
  return (
    <form action={action} className="mt-2 flex flex-col gap-2 rounded-2xl bg-white p-3" aria-label="Sửa lịch">
      <input type="hidden" name="group" value={group} />
      <input type="hidden" name="user" value={user} />
      <div className="flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <span className="font-semibold">Ngày làm</span>
          <DateQuick label="Ngày làm" name="work_date" today={todayVN()} min={min} defaultValue={date ?? ""} optional="Chưa biết" />
        </div>
        <label className="flex w-24 flex-col gap-1">
          <span className="font-semibold">Mấy công</span>
          <input name="cong" inputMode="decimal" defaultValue={cong ?? ""} className="input text-center" />
        </label>
      </div>
      <input name="note" defaultValue={note ?? ""} maxLength={80} className="input" placeholder="Ghi chú: ruộng sau nhà, bao cơm..." />
      <button className="btn-soft" disabled={pending}>{pending ? "Đang lưu..." : "Lưu"}</button>
      <Msg s={state} />
    </form>
  );
}

export function NotifyGroupForm({ group, text }: { group: string; text: string }) {
  const [state, action, pending] = useActionState<SwapState, FormData>(notifyGroup, null);
  return (
    <form action={action} className="flex flex-col gap-2">
      <input type="hidden" name="group" value={group} />
      <input type="hidden" name="text" value={text} />
      <button className="btn-primary" disabled={pending}>{pending ? "Đang gửi..." : "Báo cả nhóm"}</button>
      <Msg s={state} />
    </form>
  );
}
