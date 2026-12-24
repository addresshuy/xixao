"use client";

import { Ico } from "@/components/ico";
import { useFormAction } from "@/lib/use-form-action";
import { submitReport, type ReportState } from "@/app/bao-cao/actions";
import { REPORT_REASONS } from "@/lib/reports";

/** Nút "🚩 Báo cáo" nhỏ, mở ra chọn lý do. Dùng cho tin việc, người làm, đội máy, tin chợ, bài bảng tin. */
export function ReportButton({
  jobId,
  profileId,
  listingId,
  requestId,
  postId,
  commentId,
  tipId,
  what,
  market = false,
}: {
  jobId?: string | null;
  profileId?: string | null;
  listingId?: string | null;
  requestId?: string | null;
  postId?: string | null;
  commentId?: number | null;
  tipId?: string | null;
  what: string;
  /** Tin chợ: hiện lý do về mua bán thay cho lý do về việc làm. */
  market?: boolean;
}) {
  const feed = Boolean(postId || commentId || tipId);
  const reasons = REPORT_REASONS.filter((r) =>
    feed
      ? ["lua_dao", "chi_sai", "sai_thong_tin", "thai_do", "tin_rac", "khac"].includes(r.value)
      : market
        ? !["khong_tra_cong", "bung_viec", "chi_sai"].includes(r.value)
        : !["ep_gia", "hang_kem", "chi_sai"].includes(r.value),
  );
  const [state, action, pending] = useFormAction<ReportState>(submitReport, null);
  if (state?.ok) return <p className="w-full text-sm font-semibold text-stone-600"><Ico e="🚩" /> {state.msg}</p>;
  return (
    <details className="w-full text-stone-600">
      <summary aria-label={`Báo tin xấu về ${what}`} className="cursor-pointer py-1 text-sm underline"><Ico e="🚩" /> Báo tin xấu</summary>
      <form action={action} className="mt-2 flex flex-col gap-2 rounded-2xl bg-stone-50 p-3">
        {jobId && <input type="hidden" name="job_id" value={jobId} />}
        {profileId && <input type="hidden" name="profile_id" value={profileId} />}
        {listingId && <input type="hidden" name="listing_id" value={listingId} />}
        {requestId && <input type="hidden" name="request_id" value={requestId} />}
        {postId && <input type="hidden" name="post_id" value={postId} />}
        {commentId != null && <input type="hidden" name="comment_id" value={commentId} />}
        {tipId && <input type="hidden" name="tip_id" value={tipId} />}
        <p className="font-semibold text-stone-800">Có chuyện gì vậy?</p>
        <div className="grid grid-cols-1 gap-1.5">
          {reasons.map((r) => (
            <label
              key={r.value}
              className="flex cursor-pointer items-center gap-2 rounded-xl border border-stone-200 bg-white px-3 py-2 text-stone-800 has-[:checked]:border-red-600 has-[:checked]:bg-red-50"
            >
              <input type="radio" name="reason_code" value={r.value} className="sr-only" />
              <span aria-hidden><Ico e={r.icon} /></span> {r.label}
            </label>
          ))}
        </div>
        <textarea name="reason" maxLength={300} rows={2} className="input" placeholder="Ghi thêm (không bắt buộc)" />
        {state?.msg && <p className="font-semibold text-red-700">{state.msg}</p>}
        <button disabled={pending} className="rounded-xl bg-red-700 px-3 py-3 font-semibold text-white disabled:opacity-60">
          {pending ? "Đang gửi..." : "Gửi cho ban quản trị"}
        </button>
        <p className="text-sm">Người bị báo không biết ai báo. Báo sai nhiều lần có thể bị khoá.</p>
      </form>
    </details>
  );
}
