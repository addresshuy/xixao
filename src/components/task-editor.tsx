"use client";

import { Ico } from "@/components/ico";
import { useState } from "react";
import { STAGES, type CropTask, type Stage } from "@/lib/crops";

export type EditTask = CropTask & { stage: Stage; on: boolean };

const dayLabel = (d: number) => (d < 0 ? `${-d} ngày trước khi trồng` : d === 0 ? "Ngày trồng" : `Ngày thứ ${d}`);

/**
 * Soạn lịch việc cho cây tự thêm: việc chia theo giai đoạn, chạm ô để bỏ / chọn,
 * − + để chỉnh số người, thêm việc của mình. Gửi đi qua ô ẩn `custom_tasks` (JSON, chỉ việc đang chọn).
 */
export function TaskEditor({ tasks, onChange }: { tasks: EditTask[]; onChange: (t: EditTask[]) => void }) {
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState("");
  const [stage, setStage] = useState<Stage>("cs");
  const [day, setDay] = useState("");
  const set = (i: number, patch: Partial<EditTask>) => onChange(tasks.map((t, j) => (j === i ? { ...t, ...patch } : t)));
  const chosen = tasks.filter((t) => t.on);

  const add = () => {
    const d = Number(day);
    if (!title.trim() || !Number.isInteger(d) || d < -90 || d > 400) return;
    const used = new Set(tasks.map((t) => t.key));
    let n = tasks.length + 1;
    while (used.has(`u${n}`)) n++;
    onChange([...tasks, { key: `u${n}`, stage, title: title.trim().slice(0, 60), day: d, workers: 1, job: "viec_chung", on: true }].sort((a, b) => a.day - b.day));
    setTitle("");
    setDay("");
    setAdding(false);
  };

  return (
    <div className="flex flex-col gap-1">
      <input
        type="hidden"
        name="custom_tasks"
        value={JSON.stringify(chosen.map(({ key, stage, title, day, workers, job }) => ({ key, stage, title, day, workers, job })))}
      />
      {STAGES.map((s) => {
        const list = tasks.map((t, i) => ({ t, i })).filter(({ t }) => t.stage === s.value);
        if (!list.length) return null;
        return (
          <div key={s.value}>
            <p className="mt-3 mb-1 flex items-center gap-2 text-lg font-bold">
              <Ico e={s.icon} /> {s.label} <span className="text-base font-normal text-stone-600">{list.filter(({ t }) => t.on).length} việc</span>
            </p>
            <ul className="flex flex-col gap-2">
              {list.map(({ t, i }) => (
                <li key={t.key} className={`flex items-center gap-2 rounded-2xl bg-white p-2 ${t.on ? "" : "opacity-50"}`}>
                  <button
                    type="button"
                    aria-pressed={t.on}
                    aria-label={`${t.on ? "Bỏ" : "Chọn"} việc: ${t.title}`}
                    onClick={() => set(i, { on: !t.on })}
                    className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border-[3px] text-2xl font-bold ${
                      t.on ? "border-green-700 bg-green-700 text-white" : "border-stone-400 bg-white text-transparent"
                    }`}
                  >
                    ✓
                  </button>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold leading-tight">{t.title}</p>
                    <p className="text-sm text-stone-600">{dayLabel(t.day)}</p>
                  </div>
                  <div className="flex shrink-0 items-center">
                    <button type="button" aria-label={`Bớt người: ${t.title}`} className="h-12 w-9 text-2xl font-bold text-green-800" onClick={() => set(i, { workers: Math.max(1, (t.workers ?? 1) - 1) })}>
                      −
                    </button>
                    <span className="min-w-10 text-center font-bold" aria-label={`${t.workers ?? 1} người`}><Ico e="👤" />{t.workers ?? 1}</span>
                    <button type="button" aria-label={`Thêm người: ${t.title}`} className="h-12 w-9 text-2xl font-bold text-green-800" onClick={() => set(i, { workers: Math.min(20, (t.workers ?? 1) + 1) })}>
                      +
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
      {adding ? (
        <div className="mt-3 flex flex-col gap-2 rounded-2xl bg-white p-3">
          <label className="font-semibold" htmlFor="new_task">Tên việc</label>
          <input id="new_task" className="input" maxLength={60} placeholder="Ví dụ: Tưới nước" value={title} onChange={(e) => setTitle(e.target.value)} />
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="font-semibold" htmlFor="new_stage">Giai đoạn</label>
              <select id="new_stage" className="input" value={stage} onChange={(e) => setStage(e.target.value as Stage)}>
                {STAGES.map((s) => (
                  <option key={s.value} value={s.value}>{s.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="font-semibold" htmlFor="new_day">Ngày thứ mấy</label>
              <input id="new_day" className="input" inputMode="numeric" placeholder="Ví dụ: 20" value={day} onChange={(e) => setDay(e.target.value.replace(/[^\d-]/g, ""))} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" className="min-h-12 rounded-2xl bg-stone-100 font-semibold" onClick={() => setAdding(false)}>Thôi</button>
            <button type="button" className="min-h-12 rounded-2xl bg-green-700 font-bold text-white disabled:opacity-50" disabled={!title.trim() || day === ""} onClick={add}>
              Thêm việc này
            </button>
          </div>
        </div>
      ) : (
        <button type="button" className="mt-3 min-h-12 rounded-2xl border-2 border-dashed border-green-700 font-bold text-green-800" onClick={() => setAdding(true)}>
          ＋ Thêm việc của tôi
        </button>
      )}
      <p className="mt-1 text-sm text-stone-600">Đang chọn {chosen.length} việc. Lịch gợi ý chỉ để tham khảo, bạn sửa cho đúng cách làm của mình.</p>
    </div>
  );
}
