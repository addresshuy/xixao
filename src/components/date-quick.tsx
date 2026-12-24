"use client";

import { useState } from "react";
import { addDays, dayMonth, formatDateFull, weekdayVN } from "@/lib/constants";
import { lunarShort } from "@/lib/lunar";
import { MonthPicker } from "./month-picker";

/**
 * Chọn ngày bằng nút có thứ, ngày dương và ngày âm: Hôm nay / Ngày mai / Ngày mốt / Ngày khác (mở lịch).
 * `past`: ghi sổ việc đã qua (Hôm nay / Hôm qua). `optional`: có nút "Chưa biết".
 * Ô ngày của máy vẫn nằm trong form cho trình đọc màn hình và để gửi lên, nhưng không hiện ra.
 */
export function DateQuick({
  id,
  name,
  today,
  defaultValue = "",
  required,
  min,
  max,
  past = false,
  optional = null,
  label,
  onChange,
}: {
  id?: string;
  name: string;
  today: string;
  defaultValue?: string;
  required?: boolean;
  /** Ngày sớm nhất chọn được. Mặc định là hôm nay (hoặc không giới hạn khi ghi việc đã qua). */
  min?: string;
  max?: string;
  past?: boolean;
  /** Nhãn của nút bỏ trống, ví dụ "Chưa biết". */
  optional?: string | null;
  label?: string;
  onChange?: (iso: string) => void;
}) {
  const [value, setValue] = useState(defaultValue);
  const [open, setOpen] = useState(false);
  const lo = min ?? (past ? undefined : today);
  const hi = max ?? (past ? today : undefined);
  const days = past ? [today, addDays(today, -1)] : [today, addDays(today, 1), addDays(today, 2)];
  const names = past ? ["Hôm nay", "Hôm qua"] : ["Hôm nay", "Ngày mai", "Ngày mốt"];
  const quick = days.map((v, i) => ({ v, label: names[i] })).filter((q) => (!lo || q.v >= lo) && (!hi || q.v <= hi));
  const other = !!value && !quick.some((q) => q.v === value);
  const pick = (v: string) => {
    setValue(v);
    setOpen(false);
    onChange?.(v);
  };
  const cls = (on: boolean) =>
    `flex min-h-15 flex-col items-center justify-center rounded-2xl border px-1 py-1.5 leading-tight ${on ? "border-brand bg-brand text-white" : "border-stone-300 bg-white"}`;
  return (
    <div className="relative">
      <div className="grid grid-cols-2 gap-2" role="group" aria-label={label ?? "Chọn ngày"}>
        {quick.map((q) => (
          <button key={q.v} type="button" onClick={() => pick(q.v)} aria-pressed={value === q.v} className={cls(value === q.v)}>
            <b className="text-lg leading-tight">{q.label}</b>
            <span className="text-sm">{weekdayVN(q.v)} {dayMonth(q.v)}</span>
            <span className="text-sm">{lunarShort(q.v)}</span>
          </button>
        ))}
        <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-pressed={other} className={cls(other)}>
          {other ? (
            <>
              <b className="text-lg leading-tight">{weekdayVN(value)} {dayMonth(value)}</b>
              <span className="text-sm">{lunarShort(value)}</span>
              <span className="text-sm underline">Đổi ngày</span>
            </>
          ) : (
            <>
              <b className="text-lg leading-tight">Ngày khác</b>
              <span className="text-sm">mở lịch</span>
            </>
          )}
        </button>
        {optional && (
          <button type="button" onClick={() => pick("")} aria-pressed={!value} className={cls(!value)}>
            <b className="text-lg leading-tight">{optional}</b>
          </button>
        )}
      </div>
      {open && <MonthPicker value={value || (hi && hi < today ? hi : lo && lo > today ? lo : today)} min={lo} max={hi} onPick={pick} />}
      <input
        id={id}
        name={name}
        type="date"
        min={lo}
        max={hi}
        value={value}
        onChange={(e) => pick(e.target.value)}
        className="absolute bottom-0 left-1/2 h-px w-px opacity-0"
        tabIndex={-1}
        aria-label={label ?? "Ngày"}
        required={required}
      />
      {value && <p className="sr-only" aria-live="polite">Đã chọn {formatDateFull(value)}</p>}
    </div>
  );
}
