"use client";

import { Ico } from "@/components/ico";
import { startTransition, useState } from "react";
import { useFormAction } from "@/lib/use-form-action";
import { HELP_KINDS } from "@/lib/help";
import { VoiceTextarea } from "../../dang-viec/voice-input";
import { requestHelp, type HelpState } from "../actions";

/** Nhờ đăng giùm: chọn người, chọn việc gì, bấm 🎤 nói 1 câu. */
export function RequestForm({ helpers }: { helpers: { id: string; full_name: string; hamlet: string | null; same_hamlet: boolean }[] }) {
  const [state, action, pending] = useFormAction<HelpState>(requestHelp, null);
  const [kind, setKind] = useState("viec");
  const [body, setBody] = useState("");
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(async () => {
          await action(fd);
        });
      }}
      className="flex flex-col gap-4"
    >
      <fieldset>
        <legend className="label">Nhờ ai?</legend>
        <div className="flex flex-col gap-2" data-testid="helpers">
          {helpers.map((h, i) => (
            <label key={h.id} className="flex min-h-14 items-center gap-3 rounded-2xl border border-stone-200 bg-white px-3 has-checked:border-brand has-checked:bg-mint">
              <input type="radio" name="to" value={h.id} defaultChecked={i === 0} className="h-5 w-5" />
              <span className="text-lg font-semibold">{h.full_name}</span>
              <span className="text-stone-600">{h.same_hamlet ? `cùng ${h.hamlet ?? "ấp"}` : "gần đây"}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className="label">Cần đăng gì?</legend>
        <input type="hidden" name="kind" value={kind} />
        <div className="grid grid-cols-3 gap-2">
          {HELP_KINDS.map((k) => (
            <button
              key={k.value}
              type="button"
              aria-pressed={kind === k.value}
              onClick={() => setKind(k.value)}
              className="flex min-h-18 flex-col items-center justify-center rounded-2xl border border-stone-200 bg-white p-2 font-bold aria-pressed:border-brand aria-pressed:bg-mint"
            >
              <span className="text-2xl" aria-hidden><Ico e={k.icon} /></span>
              {k.label}
            </button>
          ))}
        </div>
      </fieldset>
      <div>
        <span className="label">Bấm <Ico e="🎤" /> nói cho người ta biết (hoặc gõ)</span>
        <VoiceTextarea name="body" value={body} onValueChange={setBody} placeholder="VD: Thứ Bảy cần 3 người cắt lúa, 2 công ruộng sau nhà, trả 300 ngàn/ngày" />
      </div>
      {state?.error && <p className="font-semibold text-red-700" role="alert">{state.error}</p>}
      {state?.ok && <p className="rounded-2xl bg-mint p-3 font-semibold text-brand-dark" role="status">{state.ok}</p>}
      <button disabled={pending} className="min-h-14 rounded-2xl bg-brand text-lg font-bold text-white disabled:opacity-50">
        {pending ? "Đang gửi..." : <><Ico e="🙏" /> Nhờ đăng giùm</>}
      </button>
    </form>
  );
}
