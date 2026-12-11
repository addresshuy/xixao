"use client";

import Link from "next/link";
import { useActionState } from "react";
import { applyJob, withdrawJob, type ApplyState } from "@/app/viec-toi-nhan/actions";

/**
 * Nút "Tôi nhận việc này" trên tin việc. Đã nhận thì hiện trạng thái và nút rút.
 * clash: tên chủ ruộng đã chọn bạn cùng ngày (để nhắc trùng lịch).
 */
export function ApplyButton({ jobId, status, clash }: { jobId: string; status: string | null; clash: string | null }) {
  const [state, action, pending] = useActionState<ApplyState, FormData>(applyJob, null);

  if (status === "chosen") {
    return (
      <Link href="/viec-toi-nhan" className="w-full rounded-xl bg-green-100 px-3 py-3 text-center font-bold text-green-900">
        🎉 Bạn được chọn · xem chi tiết
      </Link>
    );
  }
  if (status === "pending") {
    return (
      <div className="flex w-full items-center justify-between gap-2 rounded-xl bg-amber-50 px-3 py-2">
        <span className="font-semibold text-amber-900">✅ Đã nhận · đang chờ chủ ruộng chọn</span>
        <form action={withdrawJob}>
          <input type="hidden" name="job_id" value={jobId} />
          <button className="py-2 text-stone-600 underline">Rút</button>
        </form>
      </div>
    );
  }
  return (
    <form action={action} className="flex w-full flex-col gap-1">
      <input type="hidden" name="job_id" value={jobId} />
      {clash && (
        <p className="rounded-xl bg-orange-50 p-2 text-orange-900">
          ⚠️ Ngày này bạn đã được <b>{clash}</b> chọn rồi. Nhận thêm thì nhớ sắp xếp giờ nhé.
        </p>
      )}
      <button disabled={pending} className="w-full rounded-xl border-2 border-green-700 bg-white px-3 py-3 text-lg font-bold text-green-800 disabled:opacity-60">
        {pending ? "Đang gửi..." : clash ? "🙋 Vẫn nhận việc này" : "🙋 Tôi nhận việc này"}
      </button>
      {state?.msg && <p className={state.ok ? "font-semibold text-green-800" : "font-semibold text-red-700"}>{state.msg}</p>}
    </form>
  );
}
