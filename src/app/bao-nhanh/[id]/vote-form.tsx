"use client";

import { useFormAction } from "@/lib/use-form-action";
import { voteAlert, type AlertState } from "../actions";

/** "Chỗ tôi cũng vậy" / "Chỗ tôi không thấy". Nước mặn thì ghi thêm số đo nếu có máy. */
export function VoteForm({ id, salt, mine }: { id: string; salt: boolean; mine: boolean | null }) {
  const [state, action, pending] = useFormAction<AlertState>(voteAlert, null);
  return (
    <form action={action} className="flex flex-col gap-2" data-testid="vote-form">
      <input type="hidden" name="id" value={id} />
      {salt && (
        <label className="flex flex-col gap-2 rounded-2xl bg-sky-50 p-3">
          <span className="font-semibold">Chỗ bạn đo được bao nhiêu? (nếu có máy)</span>
          <span className="flex items-center gap-2">
            <input name="measure" inputMode="decimal" aria-label="Độ mặn chỗ tôi" className="input max-w-32 text-center text-xl font-bold" placeholder="2,5" />
            <b className="text-xl">phần ngàn</b>
          </span>
        </label>
      )}
      <div className="flex gap-2">
        <button
          name="yes"
          value="1"
          disabled={pending}
          className={`min-h-14 flex-1 rounded-2xl text-lg font-bold ${mine === true ? "bg-brand-dark text-white ring-4 ring-green-200" : "bg-brand text-white"}`}
        >
          {mine === true ? "✓ " : ""}Chỗ tôi cũng vậy
        </button>
        <button
          name="yes"
          value="0"
          disabled={pending}
          className={`min-h-14 flex-1 rounded-2xl border-2 text-lg font-bold ${mine === false ? "border-stone-600 bg-stone-100" : "border-stone-300 bg-white"} text-stone-800`}
        >
          {mine === false ? "✓ " : ""}Chỗ tôi không thấy
        </button>
      </div>
      {state?.error && <p className="font-semibold text-red-700" role="alert">{state.error}</p>}
    </form>
  );
}
