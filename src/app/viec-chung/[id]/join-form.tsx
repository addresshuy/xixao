"use client";

import { Ico } from "@/components/ico";
import { startTransition, useState } from "react";
import { useFormAction } from "@/lib/use-form-action";
import { joinTask, type TaskState } from "../actions";

/** Tôi tham gia (bơm nước: ghi số công ruộng) hoặc Nhà tôi góp (ghi tự do). */
export function JoinForm({ task, pump, area, joined, gave }: { task: string; pump: boolean; area: number | null; joined: boolean; gave: string | null }) {
  const [state, action, pending] = useFormAction<TaskState>(joinTask, null);
  const [give, setGive] = useState(false);
  const send = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(() => action(fd));
  };
  return (
    <div className="flex flex-col gap-3">
      {!joined && (
        <form onSubmit={send} className="flex flex-col gap-2" aria-label="Tôi tham gia">
          <input type="hidden" name="task" value={task} />
          <input type="hidden" name="role" value="join" />
          {pump && (
            <label className="flex items-center gap-2">
              <span className="flex-1 font-semibold">Ruộng nhà mình (công)</span>
              <input name="area" inputMode="decimal" defaultValue={area ?? ""} className="input w-28 text-right text-xl font-bold" aria-label="Số công ruộng" required />
            </label>
          )}
          <button disabled={pending} className="min-h-14 rounded-full bg-brand text-xl font-bold text-white disabled:opacity-50">
            <Ico e="🙋" /> {pump ? "Nhà tôi bơm chung" : "Tôi tham gia"}
          </button>
        </form>
      )}
      {give ? (
        <form onSubmit={send} className="flex flex-col gap-2 rounded-2xl bg-stone-50 p-3" aria-label="Nhà tôi góp">
          <input type="hidden" name="task" value={task} />
          <input type="hidden" name="role" value="give" />
          <input name="note" className="input" defaultValue={gave ?? ""} maxLength={120} placeholder="VD: 2 bao cát, 500 ngàn, nồi lớn" aria-label="Nhà góp gì" />
          <button disabled={pending} className="min-h-12 rounded-full border-2 border-brand font-bold text-brand disabled:opacity-50">Ghi phần góp</button>
        </form>
      ) : (
        <button type="button" onClick={() => setGive(true)} className="min-h-12 rounded-full border-2 border-brand font-bold text-brand">
          <Ico e="💚" /> {gave ? "Sửa phần nhà tôi góp" : "Nhà tôi góp"}
        </button>
      )}
      {state?.error && <p className="font-semibold text-red-700" role="alert">{state.error}</p>}
      {state?.ok && <p className="rounded-xl bg-mint p-2 font-semibold text-brand-dark" role="status">{state.ok}</p>}
    </div>
  );
}
