"use client";

import { ChevronDown } from "lucide-react";

/** Ô chọn có nhãn nhỏ ở trên, giá trị đang chọn ở dưới. Dùng bảng chọn của máy cho quen tay. */
export function SelectBox({ label, value, options, onChange, name, testid }: { label: string; value: string; options: readonly { value: string; label: string }[]; onChange: (v: string) => void; name?: string; testid?: string }) {
  return (
    <label className="relative block">
      <span className="pointer-events-none absolute top-2 left-3.5 text-sm leading-tight text-stone-600">{label}</span>
      <select
        name={name}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        data-testid={testid}
        className="w-full appearance-none truncate rounded-2xl border border-stone-300 bg-white pt-7 pr-10 pb-2 pl-3.5 text-lg leading-tight font-bold outline-none focus:border-brand"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
      <ChevronDown aria-hidden className="pointer-events-none absolute top-1/2 right-3 h-6 w-6 -translate-y-1/2" />
    </label>
  );
}
