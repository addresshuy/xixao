"use client";

import { useActionState } from "react";
import { submitReport, type ReportState } from "@/app/bao-cao/actions";
import { REPORT_REASONS } from "@/lib/reports";

/** Nút "🚩 Báo cáo" nhỏ, mở ra chọn lý do. Dùng cho tin việc, người làm, đội máy. */
export function ReportButton({ jobId, profileId, what }: { jobId?: string | null; profileId?: string | null; what: string }) {
  const [state, action, pending] = useActionState<ReportState, FormData>(submitReport, null);
  if (state?.ok) return <p className="w-full text-sm font-semibold text-stone-600">🚩 {state.msg}</p>;
  return (
    <details className="w-full text-stone-600">
      <summary className="cursor-pointer py-1 text-sm underline">🚩 Báo cáo {what}</summary>
      <form action={action} className="mt-2 flex flex-col gap-2 rounded-2xl bg-stone-50 p-3">
        {jobId && <input type="hidden" name="job_id" value={jobId} />}
        {profileId && <input type="hidden" name="profile_id" value={profileId} />}
        <p className="font-semibold text-stone-800">Có chuyện gì vậy?</p>
        <div className="grid grid-cols-1 gap-1.5">
          {REPORT_REASONS.map((r) => (
            <label
              key={r.value}
              className="flex cursor-pointer items-center gap-2 rounded-xl border-2 border-stone-200 bg-white px-3 py-2 text-stone-800 has-[:checked]:border-red-600 has-[:checked]:bg-red-50"
            >
              <input type="radio" name="reason_code" value={r.value} className="sr-only" />
              <span aria-hidden>{r.icon}</span> {r.label}
            </label>
          ))}
        </div>
        <textarea name="reason" maxLength={300} rows={2} className="input" placeholder="Ghi thêm (không bắt buộc)" />
        {state?.msg && <p className="font-semibold text-red-700">{state.msg}</p>}
        <button disabled={pending} className="rounded-xl bg-red-700 px-3 py-3 font-semibold text-white disabled:opacity-60">
          {pending ? "Đang gửi..." : "Gửi báo cáo"}
        </button>
        <p className="text-sm">Người bị báo cáo không biết ai báo. Báo sai nhiều lần có thể bị khoá.</p>
      </form>
    </details>
  );
}
