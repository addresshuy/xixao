"use client";

import Link from "next/link";
import { useState } from "react";
import { toggleTask } from "../actions";

export type TaskRow = {
  key: string;
  title: string;
  dateLabel: string;
  relLabel: string;
  done: boolean;
  late: boolean;
  soon: boolean;
  isHarvest: boolean;
};

function CheckButton({ plotId, t }: { plotId: string; t: TaskRow }) {
  return (
    <form action={toggleTask} className="shrink-0">
      <input type="hidden" name="id" value={plotId} />
      <input type="hidden" name="key" value={t.key} />
      <button
        aria-label={t.done ? `Bỏ tích: ${t.title}` : `Tích đã xong: ${t.title}`}
        aria-pressed={t.done}
        className={`flex h-12 w-12 items-center justify-center rounded-xl border-[3px] text-2xl font-bold ${
          t.done ? "border-green-700 bg-green-700 text-white" : "border-stone-400 bg-white text-transparent"
        }`}
      >
        ✓
      </button>
    </form>
  );
}

/**
 * Danh sách việc của thửa: tích ô vuông khi làm xong.
 * Việc chưa làm có nút đăng tìm người; chế độ "chọn nhiều việc" để thuê 1 người làm nhiều việc trong 1 tin.
 */
export function TaskList({ plotId, rows, editable }: { plotId: string; rows: TaskRow[]; editable: boolean }) {
  const todo = rows.filter((t) => !t.done);
  const done = rows.filter((t) => t.done);
  const [picking, setPicking] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const toggle = (k: string) => setPicked((p) => (p.includes(k) ? p.filter((x) => x !== k) : [...p, k]));
  const href = (keys: string[]) => `/dang-viec?${new URLSearchParams({ thua: plotId, viec: keys.join(",") }).toString()}`;

  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-end justify-between gap-2">
        <h2 className="text-xl font-bold">📋 Việc của thửa</h2>
        <p className="text-stone-600">
          Xong {done.length}/{rows.length}
        </p>
      </div>

      <h3 className="font-bold text-stone-700">Chưa làm ({todo.length})</h3>
      {todo.length === 0 && <p className="rounded-2xl bg-white p-4 text-center text-stone-600">🎉 Đã làm hết việc trong kế hoạch.</p>}
      {editable && todo.length > 1 && !picking && (
        <button type="button" onClick={() => setPicking(true)} className="rounded-2xl border-2 border-dashed border-amber-500 bg-amber-50 p-3 text-left font-semibold text-amber-900">
          👥 Thuê 1 người làm nhiều việc? <span className="underline">Chọn các việc</span> rồi đăng 1 tin.
        </button>
      )}
      {picking && (
        <p className="rounded-2xl bg-amber-50 p-3 font-semibold text-amber-900">Chạm vào các việc muốn gộp vào 1 tin.</p>
      )}
      <ul className="flex flex-col gap-2">
        {todo.map((t) => {
          const on = picked.includes(t.key);
          return (
            <li
              key={t.key}
              className={`rounded-2xl bg-white p-3 shadow-sm ${t.late ? "border-l-8 border-red-500" : t.soon ? "border-l-8 border-amber-400" : ""} ${on ? "ring-4 ring-amber-400" : ""}`}
            >
              <div className="flex items-center gap-3">
                {picking ? (
                  <button
                    type="button"
                    onClick={() => toggle(t.key)}
                    aria-pressed={on}
                    aria-label={`Chọn: ${t.title}`}
                    className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-[3px] text-xl font-bold ${on ? "border-amber-500 bg-amber-400 text-white" : "border-amber-400 bg-white text-transparent"}`}
                  >
                    ✓
                  </button>
                ) : (
                  editable && <CheckButton plotId={plotId} t={t} />
                )}
                <button type="button" className="min-w-0 flex-1 text-left" onClick={picking ? () => toggle(t.key) : undefined} tabIndex={picking ? 0 : -1}>
                  <p className="text-lg font-semibold leading-tight">
                    {t.isHarvest ? "🧺 " : ""}
                    {t.title}
                  </p>
                  <p className="text-stone-600">
                    {t.dateLabel} ·{" "}
                    <span className={t.late ? "font-semibold text-red-700" : t.soon ? "font-semibold text-amber-700" : ""}>{t.relLabel}</span>
                  </p>
                </button>
              </div>
              {editable && !picking && (
                <Link href={href([t.key])} className="mt-2 block rounded-xl bg-amber-100 px-3 py-2 text-center font-semibold text-amber-900">
                  👥 Đăng tìm người làm việc này
                </Link>
              )}
            </li>
          );
        })}
      </ul>

      {picking && (
        <div className="sticky bottom-3 z-10 flex gap-2 rounded-2xl bg-white p-2 shadow-lg ring-1 ring-stone-200">
          <button type="button" onClick={() => { setPicking(false); setPicked([]); }} className="rounded-xl bg-stone-100 px-4 font-semibold">
            Huỷ
          </button>
          {picked.length > 0 ? (
            <Link href={href(rows.filter((r) => picked.includes(r.key)).map((r) => r.key))} className="btn-primary flex-1 text-center">
              Đăng 1 tin cho {picked.length} việc →
            </Link>
          ) : (
            <span className="flex-1 rounded-xl bg-stone-100 px-4 py-3 text-center text-stone-600">Chưa chọn việc nào</span>
          )}
        </div>
      )}

      <details className="mt-1" open={todo.length === 0}>
        <summary className="cursor-pointer font-bold text-stone-700">✅ Đã xong ({done.length})</summary>
        <ul className="mt-2 flex flex-col gap-2">
          {done.map((t) => (
            <li key={t.key} className="flex items-center gap-3 rounded-2xl bg-white/70 p-3">
              {editable && <CheckButton plotId={plotId} t={t} />}
              <div className="min-w-0 flex-1 text-stone-600">
                <p className="font-semibold leading-tight line-through">{t.title}</p>
                <p>{t.dateLabel}</p>
              </div>
            </li>
          ))}
        </ul>
      </details>
    </section>
  );
}
