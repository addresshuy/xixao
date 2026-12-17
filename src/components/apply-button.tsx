"use client";

import Link from "next/link";
import { useActionState } from "react";
import { applyJob, withdrawJob, type ApplyState } from "@/app/viec-toi-nhan/actions";

/**
 * Nút "Tôi nhận việc này" trên tin việc. Đã nhận thì hiện trạng thái và nút rút.
 * clash: tên chủ ruộng đã chọn bạn cùng ngày (để nhắc trùng lịch).
 */
export function ApplyButton({ jobId, status, clash, mineHref = "/viec-toi-nhan" }: { jobId: string; status: string | null; clash: string | null; mineHref?: string }) {
  const [state, action, pending] = useActionState<ApplyState, FormData>(applyJob, null);

  if (status === "chosen") {
    return (
      <Link href={mineHref} className="btn-soft w-full">
        🎉 Bạn được chọn · xem chi tiết
      </Link>
    );
  }
  if (status === "pending") {
    return (
      <div className="flex w-full items-center justify-between gap-2 rounded-2xl bg-amber-50 px-4 py-2">
        <span className="font-semibold text-amber-900">✅ Đã nhận · đang chờ chủ ruộng chọn</span>
        <form action={withdrawJob}>
          <input type="hidden" name="job_id" value={jobId} />
          <button className="min-h-11 px-2 text-stone-600 underline">Rút việc</button>
        </form>
      </div>
    );
  }
  return (
    <form action={action} className="flex min-w-0 flex-[1.4] flex-col gap-1">
      <input type="hidden" name="job_id" value={jobId} />
      {clash && (
        <p className="rounded-xl bg-orange-50 p-2 text-orange-900">
          ⚠️ Ngày này bạn đã được <b>{clash}</b> chọn rồi. Nhận thêm thì nhớ sắp xếp giờ nhé.
        </p>
      )}
      <button disabled={pending} className="btn-primary">
        {pending ? "Đang gửi..." : clash ? "🙋 Vẫn nhận" : "🙋 Nhận việc"}
      </button>
      {state?.msg && <p className={state.ok ? "font-semibold text-green-800" : "font-semibold text-red-700"}>{state.msg}</p>}
    </form>
  );
}
