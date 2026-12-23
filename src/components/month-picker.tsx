"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";
import { addDays } from "@/lib/constants";
import { lunarOf } from "@/lib/lunar";

const shift = (ym: string, n: number) => new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5, 7) - 1 + n, 1)).toISOString().slice(0, 7);

/** Lịch tháng để chọn ngày: ngày dương to, ngày âm nhỏ bên dưới, rằm và mùng một màu đỏ. */
export function MonthPicker({ value, min, max, onPick }: { value: string; min?: string; max?: string; onPick: (iso: string) => void }) {
  const [ym, setYm] = useState((value || min || max || "").slice(0, 7));
  const first = `${ym}-01`;
  const total = Number(addDays(`${shift(ym, 1)}-01`, -1).slice(8));
  const lead = (new Date(`${first}T00:00:00Z`).getUTCDay() + 6) % 7;
  const noPrev = !!min && ym <= min.slice(0, 7);
  const noNext = !!max && ym >= max.slice(0, 7);
  return (
    <div className="mt-2 rounded-3xl border border-stone-200 bg-white p-3" data-testid="month-picker">
      <div className="mb-2 flex items-center justify-between">
        <button type="button" disabled={noPrev} onClick={() => setYm(shift(ym, -1))} aria-label="Tháng trước" className="btn-line w-14 px-0! disabled:opacity-30"><ChevronLeft aria-hidden className="h-7 w-7" /></button>
        <b className="text-lg" aria-live="polite">Tháng {Number(ym.slice(5))}, {ym.slice(0, 4)}</b>
        <button type="button" disabled={noNext} onClick={() => setYm(shift(ym, 1))} aria-label="Tháng sau" className="btn-line w-14 px-0! disabled:opacity-30"><ChevronRight aria-hidden className="h-7 w-7" /></button>
      </div>
      <div className="grid grid-cols-7 gap-0.5">
        {["T2", "T3", "T4", "T5", "T6", "T7", "CN"].map((d) => (
          <span key={d} className="text-center text-sm font-bold text-stone-600">{d}</span>
        ))}
        {Array.from({ length: lead }, (_, i) => <span key={`x${i}`} />)}
        {Array.from({ length: total }, (_, i) => {
          const iso = addDays(first, i);
          const l = lunarOf(iso);
          const off = (!!min && iso < min) || (!!max && iso > max);
          const on = iso === value;
          return (
            <button
              key={iso}
              type="button"
              disabled={off}
              onClick={() => onPick(iso)}
              aria-pressed={on}
              aria-label={`Ngày ${i + 1} tháng ${Number(ym.slice(5))}, âm lịch ${l.day} tháng ${l.month}`}
              className={`flex min-h-13 flex-col items-center justify-center rounded-xl ${on ? "bg-brand text-white" : off ? "opacity-30" : "active:bg-mint"}`}
            >
              <b className="text-lg leading-tight">{i + 1}</b>
              <span className={`text-xs leading-tight ${on ? "" : l.day === 1 || l.day === 15 ? "font-bold text-red-700" : "text-stone-600"}`}>{l.day === 1 || i === 0 ? `${l.day}/${l.month}` : l.day}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
