"use client";

import { DateQuick } from "@/components/date-quick";
import { Ico } from "@/components/ico";
import { startTransition, useState } from "react";
import { useFormAction } from "@/lib/use-form-action";
import { COMMUNITY_KINDS } from "@/lib/community";
import { postTask, type TaskState } from "../actions";

/** Rủ việc chung: chọn loại, ngày giờ, cần mấy người, mang gì. */
export function TaskForm({ minDate, defaultDate }: { minDate: string; defaultDate: string }) {
  const [kind, setKind] = useState<string | null>(null);
  const [state, action, pending] = useFormAction<TaskState>(postTask, null);
  const k = COMMUNITY_KINDS.find((x) => x.value === kind);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => action(fd));
      }}
      className="flex flex-col gap-4"
      aria-label="Rủ việc chung"
    >
      <input type="hidden" name="kind" value={kind ?? ""} />
      <fieldset>
        <legend className="label">Việc gì?</legend>
        <div className="grid grid-cols-2 gap-2" data-testid="community-kinds">
          {COMMUNITY_KINDS.map((x) => (
            <button
              key={x.value}
              type="button"
              aria-pressed={kind === x.value}
              onClick={() => setKind(x.value)}
              className="flex min-h-18 items-center gap-2 rounded-2xl border border-stone-200 bg-white p-3 text-left aria-pressed:border-brand aria-pressed:bg-mint"
            >
              <span className="text-3xl" aria-hidden><Ico e={x.icon} /></span>
              <span className="font-bold leading-tight">{x.label}</span>
            </button>
          ))}
        </div>
      </fieldset>
      {k && (
        <>
          {kind === "dam_tang" && <p className="rounded-2xl bg-stone-100 p-3">🕯️ Chỉ bà con trong ấp thấy tin này, không hiện ở nơi khác.</p>}
          <label className="flex flex-col gap-1">
            <span className="label">Tên việc</span>
            <input key={k.value} name="title" className="input" defaultValue={kind === "khac" ? "" : k.label} placeholder="VD: Sửa cầu khỉ đầu kênh" maxLength={80} />
          </label>
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-1">
              <span className="label">Ngày</span>
              <DateQuick label="Ngày làm" name="work_date" today={minDate} defaultValue={defaultDate} required />
            </div>
            <label className="flex flex-col gap-1">
              <span className="label">Mấy giờ</span>
              <input type="time" name="work_time" className="input" defaultValue="07:00" />
            </label>
          </div>
          <label className="flex flex-col gap-1">
            <span className="label">Ở đâu</span>
            <input name="place" className="input" placeholder="VD: Đầu kênh Ba Lăng" maxLength={80} />
          </label>
          {kind !== "bom_nuoc" && (
            <div className="grid grid-cols-[7rem_1fr] gap-2">
              <label className="flex flex-col gap-1">
                <span className="label">Cần mấy người</span>
                <input name="people" inputMode="numeric" className="input" placeholder="10" />
              </label>
              <label className="flex flex-col gap-1">
                <span className="label">Mang theo</span>
                <input key={k.value} name="bring" className="input" defaultValue={k.bring} placeholder="VD: cuốc, xuồng" maxLength={120} />
              </label>
            </div>
          )}
          {kind === "bom_nuoc" && (
            <label className="flex flex-col gap-1">
              <span className="label">Tiền bơm cả đợt (để chia theo diện tích)</span>
              <input name="fee" inputMode="decimal" className="input" placeholder="VD: 3tr" />
              <span className="text-sm text-stone-600">Mỗi nhà ghi số công ruộng, app tự chia. App chỉ tính, không thu tiền.</span>
            </label>
          )}
          <label className="flex flex-col gap-1">
            <span className="label">Ghi thêm</span>
            <textarea name="note" className="input min-h-24" maxLength={500} placeholder="VD: Nhà nào có máy bơm nhỏ thì mang theo" />
          </label>
        </>
      )}
      {state?.error && <p className="font-semibold text-red-700" role="alert">{state.error}</p>}
      <button disabled={pending || !kind} className="min-h-14 rounded-full bg-brand text-xl font-bold text-white disabled:opacity-50">
        {pending ? "Đang báo…" : "Báo cho bà con trong ấp"}
      </button>
    </form>
  );
}
