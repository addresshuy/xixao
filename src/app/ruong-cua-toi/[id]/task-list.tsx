"use client";

import { Ico } from "@/components/ico";
import Link from "next/link";
import { useState } from "react";
import { STAGES, type Stage } from "@/lib/crops";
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
  stage: Stage;
  workers: number;
};

/** Sâu bệnh hay gặp ở một giai đoạn; `hot` = bà con gần đây đang báo bị. */
export type StagePest = { key: string; icon: string; name: string; href: string; hot: boolean };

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
      {todo.length === 0 && <p className="rounded-2xl bg-white p-4 text-center"><Ico e="🎉" /> Đã làm hết việc trong kế hoạch.</p>}
      <ul className="flex flex-col gap-2">
        {todo.map((t) => (
          <li key={t.key} className={`flex items-center gap-3 rounded-2xl bg-white p-3 ${t.late ? "border-l-8 border-red-500" : t.soon ? "border-l-8 border-amber-400" : ""}`}>
            {editable && <CheckButton plotId={plotId} t={t} />}
            <div className="min-w-0 flex-1">
              <p className="text-lg font-semibold leading-tight">
                {t.isHarvest ? <><Ico e="🧺" /> </> : ""}
                {t.title}
              </p>
              <p className="text-stone-600">
                {t.dateLabel}, <span className={t.late ? "font-semibold text-red-700" : t.soon ? "font-semibold text-amber-700" : ""}>{t.relLabel}</span>
              </p>
            </div>
            {editable && (
              <Link href={hireHref(plotId, [t.key])} aria-label={`Thuê người: ${t.title}`} className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-2xl">
                <Ico e="👥" />
              </Link>
            )}
          </li>
        ))}
      </ul>
      {done.length > 0 && (
        <>
          <h3 className="font-bold"><Ico e="✅" /> Đã xong ({done.length})</h3>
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
export function HirePicker({ plotId, rows, preselect, inline = false }: { plotId: string; rows: TaskRow[]; preselect: string[]; inline?: boolean }) {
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
                className={`flex w-full items-center gap-3 rounded-2xl border-[3px] bg-white p-3 text-left ${on ? "border-amber-500 bg-amber-50" : "border-transparent"}`}
              >
                <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-[3px] text-xl font-bold ${on ? "border-amber-500 bg-amber-400 text-white" : "border-stone-300 text-transparent"}`} aria-hidden>
                  ✓
                </span>
                <span className="min-w-0 flex-1">
                  <b className="block text-lg leading-tight">{t.title}</b>
                  <span className="text-stone-600">
                    {t.dateLabel}, {t.relLabel}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {todo.length === 0 && <p className="rounded-2xl bg-white p-4">Không còn việc nào trong kế hoạch.</p>}
      <div className={`flex flex-col gap-2 pt-2 ${inline ? "" : "sticky bottom-0 bg-stone-50"}`}>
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

/**
 * Tiến độ theo giai đoạn: các bước Chuẩn bị → Thu hoạch, giai đoạn đang làm (tính theo lịch) tô vàng.
 * Giai đoạn đã tới: tích xong, thuê người. Giai đoạn chưa tới: chỉ xem trước, thêm hoặc sửa việc.
 */
export function StageProgress({
  plotId,
  rows,
  reached,
  current,
  initial,
  editable,
  pests = {},
  photos = {},
  cropLabel = "",
}: {
  plotId: string;
  rows: TaskRow[];
  reached: Stage[];
  current: Stage | null;
  /** Giai đoạn mở sẵn, ví dụ vừa sửa việc xong quay lại. */
  initial?: Stage;
  editable: boolean;
  pests?: Partial<Record<Stage, StagePest[]>>;
  /** Ảnh cây ở từng giai đoạn; cây chưa có ảnh thì dùng biểu tượng. */
  photos?: Partial<Record<Stage, string>>;
  cropLabel?: string;
}) {
  const stages = STAGES.filter((s) => rows.some((r) => r.stage === s.value));
  const allDone = rows.every((r) => r.done);
  const curIdx = allDone || !editable ? stages.length : stages.findIndex((s) => s.value === current);
  const [sel, setSel] = useState(() => {
    const i = stages.findIndex((s) => s.value === initial);
    return i >= 0 ? i : Math.max(0, Math.min(curIdx, stages.length - 1));
  });
  const [hiring, setHiring] = useState(false);
  if (!stages.length) return null;
  const s = stages[sel];
  const list = rows.filter((r) => r.stage === s.value);
  const left = list.filter((r) => !r.done);
  const ready = editable && reached.includes(s.value);
  const waiting = editable && !ready;
  const stagePests = [...(pests[s.value] ?? [])].sort((a, b) => Number(b.hot) - Number(a.hot));
  return (
    <section id="tien-do" className="scroll-mt-4 rounded-3xl bg-white p-4 border border-stone-200" aria-label="Tiến độ theo giai đoạn">
      <p className="font-semibold text-stone-600">Tiến độ mùa vụ</p>
      <ol className="mt-2 flex">
        {stages.map((st, i) => {
          const undone = rows.some((r) => r.stage === st.value && !r.done);
          const state = i === curIdx ? "now" : i > curIdx ? "next" : undone && editable ? "late" : "done";
          return (
            <li key={st.value} className="relative flex flex-1 flex-col items-center">
              {i > 0 && <span aria-hidden className={`absolute top-[22px] right-1/2 left-[-50%] h-1 ${state === "next" ? "bg-stone-200" : "bg-green-700"}`} />}
              <button
                type="button"
                aria-pressed={i === sel}
                aria-label={`${st.label}${state === "done" ? ", đã xong" : state === "now" ? ", đang làm" : state === "late" ? ", còn việc chưa làm" : ", chưa tới"}`}
                onClick={() => {
                  setSel(i);
                  setHiring(false);
                }}
                className="relative z-10 flex flex-col items-center gap-1"
              >
                <span
                  className={`relative flex h-11 w-11 items-center justify-center rounded-full border-[3px] border-white text-xl ${
                    state === "done" ? "bg-green-700 text-white" : state === "now" ? "bg-amber-300 ring-[3px] ring-green-700" : state === "late" ? "bg-amber-100 ring-2 ring-amber-500" : "bg-stone-100"
                  }`}
                >
                  {photos[st.value] ? (
                    <>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={photos[st.value]} alt="" className={`h-9 w-9 rounded-full object-contain ${state === "done" ? "bg-white" : ""}`} />
                      {state === "done" && <span aria-hidden className="absolute -right-1.5 -bottom-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-green-700 text-xs text-white ring-2 ring-white">✓</span>}
                    </>
                  ) : state === "done" ? (
                    "✓"
                  ) : (
                    st.icon
                  )}
                  {state !== "done" && pests[st.value]?.some((p) => p.hot) && (
                    <span aria-hidden className="absolute -top-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-red-600 text-[11px] text-white">!</span>
                  )}
                </span>
                <span className={`text-center text-sm leading-tight font-semibold ${i === sel ? "text-green-800 underline decoration-amber-400 decoration-[3px] underline-offset-4" : "text-stone-600"}`}>
                  {st.label}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
      <div className="mt-3 rounded-2xl border-2 border-green-100 p-3">
        {photos[s.value] && (
          <div className="mb-3 flex h-40 items-center justify-center rounded-xl bg-gradient-to-b from-amber-50 to-mint p-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={photos[s.value]} alt={`Hình ${cropLabel || "cây"} lúc ${s.label.toLowerCase()}`} data-testid="stage-photo" className="h-full w-auto object-contain" />
          </div>
        )}
        <p className="text-lg font-bold">
          <Ico e={s.icon} /> {s.label}{" "}
          {sel === curIdx && <span className="rounded-lg bg-amber-100 px-2 text-sm text-amber-900">Đang ở đây</span>}
          {waiting && <span className="rounded-lg bg-stone-100 px-2 text-sm text-stone-700">Chưa tới</span>}
        </p>
        <p className="text-stone-600">{waiting && left.length ? `${left.length} việc sẽ làm, ${left[0].relLabel.toLowerCase()}${left[0].relLabel.startsWith("Còn") ? " nữa" : ""} bắt đầu` : left.length ? `${left.length} việc chưa làm` : "Đã xong giai đoạn này"}</p>
        {!left.length && sel === curIdx && stages[sel + 1] && <p className="text-stone-600">Tiếp theo: {stages[sel + 1].label}, {rows.find((r) => r.stage === stages[sel + 1].value)?.relLabel.toLowerCase()}</p>}
        {stagePests.length > 0 && (
          <div className="mt-2 rounded-xl bg-lime-50 p-2" data-testid="stage-pests">
            <p className="text-sm font-semibold text-stone-700"><Ico e="🐛" /> {s.label} hay gặp{cropLabel ? ` ở ${cropLabel}` : ""}:</p>
            <ul className="mt-1 flex flex-wrap gap-1.5">
              {stagePests.slice(0, 4).map((p) => (
                <li key={p.key}>
                  <Link
                    href={p.href}
                    className={`inline-flex min-h-10 items-center gap-1 rounded-full px-3 font-semibold ${p.hot ? "bg-red-100 text-red-800 ring-2 ring-red-300" : "bg-white text-stone-800 ring-1 ring-black/10"}`}
                  >
                    {p.hot ? <Ico e="🚨" /> : p.icon} {p.name}
                  </Link>
                </li>
              ))}
              {stagePests.length > 4 && <li className="self-center text-sm text-stone-600">+{stagePests.length - 4} loại khác</li>}
            </ul>
            {stagePests.some((p) => p.hot) && <p className="mt-1 text-sm text-red-800"><Ico e="🚨" /> Bà con gần bạn đang báo bị, thăm đồng xem nhé.</p>}
          </div>
        )}
        {hiring ? (
          <div className="mt-2">
            <HirePicker plotId={plotId} rows={list} preselect={left.map((r) => r.key)} inline />
            <button type="button" className="mt-2 w-full py-2 text-green-800 underline" onClick={() => setHiring(false)}>
              <Ico e="←" /> Quay lại việc của giai đoạn
            </button>
          </div>
        ) : (
          <>
            <ul className="mt-1 flex flex-col">
              {list.map((t) => (
                <li key={t.key} className="flex items-center gap-3 border-t border-stone-100 py-2">
                  {ready ? <CheckButton plotId={plotId} t={t} /> : (!waiting || t.done) && <span className="w-12 text-center text-xl">{t.done ? <Ico e="✅" /> : "⬜"}</span>}
                  <div className="min-w-0 flex-1">
                    <p className={`font-semibold leading-tight ${t.done ? "text-stone-500 line-through" : ""}`}>{t.title}</p>
                    <p className="text-sm text-stone-600">
                      {t.dateLabel}
                      {!t.done && t.relLabel !== t.dateLabel && (
                        <>
                          {", "}
                          <span className={t.late ? "font-semibold text-red-700" : t.soon ? "font-semibold text-amber-700" : ""}>{t.relLabel.toLowerCase()}</span>
                        </>
                      )}
                    </p>
                    {waiting && t.workers > 1 && <p className="text-sm text-stone-600">Thường cần khoảng {t.workers} người</p>}
                  </div>
                </li>
              ))}
            </ul>
            {ready && left.length > 0 && (
              <button type="button" className="mt-2 flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-amber-100 text-lg font-bold text-amber-900" onClick={() => setHiring(true)}>
                <Ico e="👥" /> Thuê người cho {s.label.toLowerCase()}
              </button>
            )}
            {editable && (
              <Link href={`/ruong-cua-toi/${plotId}/sua-viec?gd=${s.value}`} className="btn-soft mt-2 w-full">
                <Ico e="✏" /> Thêm, sửa việc
              </Link>
            )}
          </>
        )}
      </div>
    </section>
  );
}
