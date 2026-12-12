"use client";

import { useSyncExternalStore } from "react";

const SIZES = [
  { value: "vua", label: "Vừa", sample: "text-base" },
  { value: "to", label: "To", sample: "text-lg" },
  { value: "rat_to", label: "Rất to", sample: "text-xl" },
] as const;

// Cỡ chữ nằm ở <html data-fs>, do script trong layout đặt lúc mở app.
const listeners = new Set<() => void>();
const readSize = () => document.documentElement.dataset.fs ?? "vua";
function applySize(v: string) {
  const html = document.documentElement;
  if (v === "vua") html.removeAttribute("data-fs");
  else html.setAttribute("data-fs", v);
  try {
    localStorage.setItem("xx-fs", v);
  } catch {
    // Trình duyệt chặn lưu: vẫn áp cho lần mở này
  }
  listeners.forEach((l) => l());
}
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** Cỡ chữ toàn app: lưu trên máy này (localStorage), áp ngay không cần tải lại. */
export function FontSizePicker() {
  const size = useSyncExternalStore(subscribe, readSize, () => "vua");
  const pick = applySize;
  return (
    <section className="card flex flex-col gap-3">
      <h2 className="text-lg font-bold">🔠 Cỡ chữ</h2>
      <div role="radiogroup" aria-label="Cỡ chữ" className="grid grid-cols-3 gap-2">
        {SIZES.map((s) => (
          <button
            key={s.value}
            type="button"
            role="radio"
            aria-checked={size === s.value}
            onClick={() => pick(s.value)}
            className={`min-h-13 rounded-full font-bold ${s.sample} ${size === s.value ? "bg-brand text-white" : "bg-mint text-brand-dark"}`}
          >
            {s.label}
          </button>
        ))}
      </div>
      <p className="text-stone-600">Chữ to hơn thì dễ đọc hơn, nhưng mỗi màn hình hiện được ít thông tin hơn.</p>
    </section>
  );
}
