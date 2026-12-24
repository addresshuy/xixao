"use client";

import { useId } from "react";
import { formatMoneyShort, parseTypedMoney, type MoneyUnit } from "@/lib/money";

type Option = { value: string; label: string };

/**
 * Ô nhập số có đơn vị nằm ngay cạnh số, trong cùng một khung. `units`: chạm để đổi đơn vị (Kg / Tấn, Ngàn / Triệu).
 * `read`: câu đọc lại số vừa gõ, để biết chắc là bao nhiêu.
 */
export function NumberField({
  label,
  name,
  value,
  onChange,
  unit,
  units,
  unitValue,
  onUnit,
  read,
  bad = false,
  placeholder,
  autoFocus,
}: {
  label: string;
  name?: string;
  value: string;
  onChange: (v: string) => void;
  /** Chữ đứng cạnh số khi chỉ có một đơn vị. */
  unit?: string;
  units?: readonly Option[];
  unitValue?: string;
  onUnit?: (v: string) => void;
  read?: string | null;
  bad?: boolean;
  placeholder?: string;
  autoFocus?: boolean;
}) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="text-lg leading-tight font-semibold">{label}</label>
      <div className={`mt-1 flex items-center gap-2 rounded-2xl border bg-white pr-1.5 ${bad ? "border-red-700" : "border-stone-300 focus-within:border-brand"}`} data-testid="number-box">
        <input
          id={id}
          name={name}
          inputMode="decimal"
          autoComplete="off"
          aria-describedby={read ? `${id}-doc` : undefined}
          aria-invalid={bad || undefined}
          className="min-h-14 w-full min-w-0 flex-1 rounded-2xl bg-transparent px-4 text-2xl font-bold outline-none placeholder:font-normal placeholder:text-stone-400"
          placeholder={placeholder}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          autoFocus={autoFocus}
        />
        {units ? (
          <span className="flex shrink-0 rounded-xl bg-stone-100 p-0.5" role="group" aria-label={`${label}: đơn vị`}>
            {units.map((u) => (
              <button key={u.value} type="button" aria-pressed={unitValue === u.value} onClick={() => onUnit?.(u.value)} className={`min-h-11 rounded-xl px-3 text-lg font-semibold ${unitValue === u.value ? "bg-brand text-white" : "text-stone-700"}`}>
                {u.label}
              </button>
            ))}
          </span>
        ) : (
          <label htmlFor={id} className="shrink-0 pr-3 text-lg font-semibold text-stone-700">{unit}</label>
        )}
      </div>
      <p id={`${id}-doc`} className={`mt-1 min-h-6 px-1 leading-tight ${bad ? "font-semibold text-red-700" : "text-stone-700"}`} aria-live="polite">
        {read}
      </p>
    </div>
  );
}

const MONEY_UNITS = [
  { value: "ngan", label: "Ngàn" },
  { value: "trieu", label: "Triệu" },
] as const;

/** Đọc số tiền thành chữ dễ hiểu: "= 1.500.000 đồng (1,5 triệu)". */
export function readMoney(v: number) {
  const full = `= ${Math.round(v).toLocaleString("vi-VN")} đồng`;
  return v >= 1e6 ? `${full} (${formatMoneyShort(v)})` : full;
}

/** Ô tiền: gõ số, chọn Ngàn hay Triệu, đọc lại đủ số đồng. Gửi lên bằng `name`, tính sẵn ra đồng. */
export function MoneyField({
  label,
  name,
  value,
  onChange,
  unit,
  onUnit,
  placeholder,
  autoFocus,
}: {
  label: string;
  name: string;
  value: string;
  onChange: (v: string) => void;
  unit: MoneyUnit;
  onUnit: (u: MoneyUnit) => void;
  placeholder?: string;
  autoFocus?: boolean;
}) {
  const v = parseTypedMoney(value, unit);
  return (
    <>
      <NumberField
        label={label}
        value={value}
        onChange={onChange}
        units={MONEY_UNITS}
        unitValue={unit}
        onUnit={(u) => onUnit(u as MoneyUnit)}
        read={v === "invalid" ? "Chỉ gõ số thôi, ví dụ 500." : v == null ? "Gõ số rồi chọn Ngàn hay Triệu." : readMoney(v)}
        bad={v === "invalid"}
        placeholder={placeholder}
        autoFocus={autoFocus}
      />
      <input type="hidden" name={name} value={typeof v === "number" ? `${v}đ` : value} />
    </>
  );
}
