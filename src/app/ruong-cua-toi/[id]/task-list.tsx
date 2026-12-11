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

const hireHref = (plotId: string, keys: string[]) => `/dang-viec?${new URLSearchParams({ thua: plotId, viec: keys.join(",") }).toString()}`;

export function CheckButton({ plotId, t, big = false }: { plotId: string; t: Pick<TaskRow, "key" | "title" | "done">; big?: boolean }) {
  return (
    <form action={toggleTask} className="shrink-0">
      <input type="hidden" name="id" value={plotId} />
      <input type="hidden" name="key" value={t.key} />
      <button
        aria-label={t.done ? `Bỏ tích: ${t.title}` : `Tích đã xong: ${t.title}`}
        aria-pressed={t.done}
        className={`flex items-center justify-center rounded-xl border-[3px] font-bold ${big ? "h-14 w-14 text-3xl" : "h-12 w-12 text-2xl"} ${
          t.done ? "border-green-700 bg-green-700 text-white" : "border-stone-400 bg-white text-transparent"
        }`}
      >
        ✓
      </button>
    </form>
  );
}

/** Danh sách việc: ô vuông để tích xong, nút 👥 để thuê người cho việc đó. */
export function TaskList({ plotId, rows, editable }: { plotId: string; rows: TaskRow[]; editable: boolean }) {
  const todo = rows.filter((t) => !t.done);
  const done = rows.filter((t) => t.done);
  return (
    <div className="flex flex-col gap-3">
      <p className="text-stone-600">
        Đã xong {done.length}/{rows.length} việc. Chạm ô vuông khi làm xong.
      </p>
      <h3 className="font-bold">Chưa làm ({todo.length})</h3>
      {todo.length === 0 && <p className="rounded-2xl bg-white p-4 text-center">🎉 Đã làm hết việc trong kế hoạch.</p>}
      <ul className="flex flex-col gap-2">
        {todo.map((t) => (
          <li key={t.key} className={`flex items-center gap-3 rounded-2xl bg-white p-3 shadow-sm ${t.late ? "border-l-8 border-red-500" : t.soon ? "border-l-8 border-amber-400" : ""}`}>
            {editable && <CheckButton plotId={plotId} t={t} />}
            <div className="min-w-0 flex-1">
              <p className="text-lg font-semibold leading-tight">
                {t.isHarvest ? "🧺 " : ""}
                {t.title}
              </p>
              <p className="text-stone-600">
                {t.dateLabel} · <span className={t.late ? "font-semibold text-red-700" : t.soon ? "font-semibold text-amber-700" : ""}>{t.relLabel}</span>
              </p>
            </div>
            {editable && (
              <Link href={hireHref(plotId, [t.key])} aria-label={`Thuê người: ${t.title}`} className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-2xl">
                👥
              </Link>
            )}
          </li>
        ))}
      </ul>
      {done.length > 0 && (
        <>
          <h3 className="font-bold">✅ Đã xong ({done.length})</h3>
          <ul className="flex flex-col gap-2">
            {done.map((t) => (
              <li key={t.key} className="flex items-center gap-3 rounded-2xl bg-white/60 p-3">
                {editable && <CheckButton plotId={plotId} t={t} />}
                <div className="min-w-0 flex-1 text-stone-600">
                  <p className="font-semibold leading-tight line-through">{t.title}</p>
                  <p>{t.dateLabel}</p>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

/** Thuê người: chạm chọn 1 hay nhiều việc, rồi đăng 1 tin. Việc sắp tới được chọn sẵn. */
export function HirePicker({ plotId, rows, preselect }: { plotId: string; rows: TaskRow[]; preselect: string[] }) {
  const todo = rows.filter((t) => !t.done);
  const [picked, setPicked] = useState<string[]>(preselect);
  const toggle = (k: string) => setPicked((p) => (p.includes(k) ? p.filter((x) => x !== k) : [...p, k]));
  const keys = todo.filter((t) => picked.includes(t.key)).map((t) => t.key);
  return (
    <div className="flex flex-col gap-3">
      <p className="text-lg">
        <b>Bước 1.</b> Chạm chọn việc cần người làm. Chọn nhiều việc thì 1 người làm hết, chỉ đăng 1 tin.
      </p>
      <ul className="flex flex-col gap-2">
        {todo.map((t) => {
          const on = picked.includes(t.key);
          return (
            <li key={t.key}>
              <button
                type="button"
                onClick={() => toggle(t.key)}
                aria-pressed={on}
                className={`flex w-full items-center gap-3 rounded-2xl border-[3px] bg-white p-3 text-left ${on ? "border-amber-500 bg-amber-50" : "border-transparent shadow-sm"}`}
              >
                <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-[3px] text-xl font-bold ${on ? "border-amber-500 bg-amber-400 text-white" : "border-stone-300 text-transparent"}`} aria-hidden>
                  ✓
                </span>
                <span className="min-w-0 flex-1">
                  <b className="block text-lg leading-tight">{t.title}</b>
                  <span className="text-stone-600">
                    {t.dateLabel} · {t.relLabel}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {todo.length === 0 && <p className="rounded-2xl bg-white p-4">Không còn việc nào trong kế hoạch.</p>}
      <div className="sticky bottom-0 flex flex-col gap-2 bg-stone-50 pt-2">
        {keys.length > 0 ? (
          <Link href={hireHref(plotId, keys)} className="btn-primary text-center">
            Bước 2. Đăng 1 tin cho {keys.length} việc →
          </Link>
        ) : (
          <p className="rounded-xl bg-stone-200 px-4 py-3 text-center">Chưa chọn việc nào</p>
        )}
        <Link href={`/dang-viec?thua=${plotId}`} className="py-2 text-center text-green-800 underline">
          Việc khác, không có trong danh sách
        </Link>
      </div>
    </div>
  );
}
