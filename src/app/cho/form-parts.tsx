"use client";

import { Ico } from "@/components/ico";
import { CropThumb } from "@/components/crop-thumb";
import { useState } from "react";
import { MARKET_CROPS, QUALITY } from "@/lib/market";

/** Chọn loại nông sản bằng icon; "Loại khác" thì hiện ô gõ tên. */
export function CropPicker({ defaultCrop, defaultOther, refs }: { defaultCrop: string | null; defaultOther?: string | null; refs?: Record<string, string> }) {
  const [crop, setCrop] = useState(defaultCrop ?? "");
  return (
    <fieldset>
      <legend className="label">Loại nông sản</legend>
      <div className="grid grid-cols-3 gap-2">
        {MARKET_CROPS.map((c) => (
          <label
            key={c.value}
            className="flex cursor-pointer flex-col items-center gap-1 rounded-2xl border border-stone-200 bg-white p-2 text-center has-[:checked]:border-brand has-[:checked]:bg-mint"
          >
            <input type="radio" name="crop" value={c.value} className="sr-only" required checked={crop === c.value} onChange={() => setCrop(c.value)} />
            <CropThumb k={c.value} icon={c.icon} size="h-12 w-12" />
            <span className="leading-tight font-semibold">{c.label}</span>
          </label>
        ))}
      </div>
      {crop === "khac" && (
        <input name="crop_other" className="input mt-2" placeholder="Tên nông sản, ví dụ: Sầu riêng, Dưa hấu" maxLength={60} defaultValue={defaultOther ?? ""} required aria-label="Tên nông sản" />
      )}
      {refs?.[crop] && (
        <p className="mt-2 rounded-xl bg-mint px-3 py-2 text-brand-dark" data-testid="price-ref">
          <Ico e="💹" /> Giá thương lái mua quanh đây: <b>{refs[crop]}</b>{" "}
          <a href={`/gia/${crop}`} className="underline">Xem bảng giá</a>
        </p>
      )}
    </fieldset>
  );
}

/** Ô số lượng + chọn ký / tấn. */
export function QtyInput({
  name = "quantity",
  label,
  defaultValue,
  defaultTon = false,
  required = true,
  hint,
}: {
  name?: string;
  label: string;
  defaultValue?: string | number | null;
  defaultTon?: boolean;
  required?: boolean;
  hint?: string;
}) {
  const [ton, setTon] = useState(defaultTon);
  return (
    <div>
      <label className="label" htmlFor={name}>{label}</label>
      <div className="flex items-center gap-2">
        <input id={name} name={name} inputMode="decimal" className="input text-2xl font-bold" defaultValue={defaultValue ?? ""} required={required} />
        <div className="flex shrink-0 rounded-full bg-mint p-1" role="radiogroup" aria-label="Đơn vị">
          {[
            { v: false, t: "ký" },
            { v: true, t: "tấn" },
          ].map((u) => (
            <button
              key={u.t}
              type="button"
              role="radio"
              aria-checked={ton === u.v}
              onClick={() => setTon(u.v)}
              className={`min-h-11 rounded-full px-4 font-bold ${ton === u.v ? "bg-brand text-white" : "text-brand-dark"}`}
            >
              {u.t}
            </button>
          ))}
        </div>
      </div>
      <input type="hidden" name={name === "quantity" ? "qty_unit" : `${name}_unit`} value={ton ? "tan" : "ky"} />
      {hint && <p className="mt-1 text-stone-600">{hint}</p>}
    </div>
  );
}

/** Ô giá theo ngàn đồng / ký. */
export function PriceInput({ name, label, defaultValue, hint }: { name: string; label: string; defaultValue?: number | null; hint?: string }) {
  return (
    <div>
      <label className="label" htmlFor={name}>{label}</label>
      <div className="flex items-center gap-2">
        <input id={name} name={name} inputMode="decimal" className="input text-2xl font-bold" placeholder="8" defaultValue={defaultValue != null ? String(defaultValue / 1000).replace(".", ",") : ""} />
        <span className="shrink-0 text-lg font-semibold">ngàn một ký</span>
      </div>
      {hint && <p className="mt-1 text-stone-600">{hint}</p>}
    </div>
  );
}

/** Chọn chất lượng / chứng nhận (nhiều ô). */
export function QualityPicker({ name, legend, hint, defaults = [] }: { name: string; legend: string; hint?: string; defaults?: string[] }) {
  return (
    <fieldset>
      <legend className="label">{legend}</legend>
      {hint && <p className="-mt-1 mb-2 text-stone-600">{hint}</p>}
      <div className="grid grid-cols-1 gap-2">
        {QUALITY.map((q) => (
          <label
            key={q.value}
            className="flex min-h-12 cursor-pointer items-center gap-3 rounded-2xl border border-stone-200 bg-white px-3 py-2 has-[:checked]:border-brand has-[:checked]:bg-mint"
          >
            <input type="checkbox" name={name} value={q.value} defaultChecked={defaults.includes(q.value)} className="h-6 w-6 accent-green-700" />
            <span aria-hidden className="text-xl"><Ico e={q.icon} /></span>
            <span className="font-semibold">{q.label}</span>
            {q.cert && <span className="ml-auto text-sm text-stone-500">cần giấy</span>}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
