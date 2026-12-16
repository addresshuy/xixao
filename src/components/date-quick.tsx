"use client";

import { useState } from "react";

const addDays = (iso: string, n: number) => {
  const d = new Date(iso + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

/**
 * Ô chọn ngày kèm nút bấm nhanh Hôm nay / Ngày mai / Ngày kia:
 * cô chú lớn tuổi khỏi phải mở lịch, ít bấm nhầm tháng.
 */
export function DateQuick({ id, name, today, defaultValue, required }: { id: string; name: string; today: string; defaultValue: string; required?: boolean }) {
  const [value, setValue] = useState(defaultValue);
  const quick = [
    { label: "Hôm nay", v: today },
    { label: "Ngày mai", v: addDays(today, 1) },
    { label: "Ngày kia", v: addDays(today, 2) },
  ];
  return (
    <>
      <div className="mb-2 flex gap-2" role="group" aria-label="Chọn nhanh ngày">
        {quick.map((q) => (
          <button
            key={q.label}
            type="button"
            onClick={() => setValue(q.v)}
            aria-pressed={value === q.v}
            className={`min-h-12 flex-1 rounded-full px-2 text-lg font-bold ${value === q.v ? "bg-brand text-white" : "bg-mint text-brand-dark"}`}
          >
            {q.label}
          </button>
        ))}
      </div>
      <input id={id} name={name} type="date" min={today} value={value} onChange={(e) => setValue(e.target.value)} className="input" required={required} />
    </>
  );
}
