"use client";

import { Pencil } from "lucide-react";
import { useEffect, useRef } from "react";

export type ReviewRow = { label: string; value: string | null | undefined; big?: boolean };

/** Bước "Xem lại" trước khi đăng: đọc lại những gì vừa chọn, sửa được, rồi mới đăng. Đặt trong form, nút Đăng là nút gửi. */
export function Review({ title = "Xem lại trước khi đăng", rows, submit, pending, error, onEdit, children }: { title?: string; rows: ReviewRow[]; submit: string; pending: boolean; error?: string | null; onEdit: () => void; children?: React.ReactNode }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    ref.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0 });
  }, []);
  return (
    <section className="flex flex-col gap-4" data-testid="review">
      <h2 ref={ref} tabIndex={-1} className="text-2xl font-bold outline-none">{title}</h2>
      <dl className="card flex flex-col divide-y divide-stone-200 py-1!">
        {rows
          .filter((r) => r.value)
          .map((r) => (
            <div key={r.label} className="py-2.5">
              <dt className="text-stone-600">{r.label}</dt>
              <dd className={r.big ? "text-2xl font-extrabold text-brand-dark" : "text-lg font-semibold whitespace-pre-line"}>{r.value}</dd>
            </div>
          ))}
      </dl>
      {children}
      {error && <p className="rounded-2xl bg-red-50 p-3 font-semibold text-red-800" role="alert">{error}</p>}
      <button className="btn-primary" disabled={pending}>{pending ? "Đang đăng..." : submit}</button>
      <button type="button" onClick={onEdit} disabled={pending} className="btn-line"><Pencil aria-hidden className="h-6 w-6" /> Sửa lại</button>
    </section>
  );
}
