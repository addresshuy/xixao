"use client";

import { useFormAction } from "@/lib/use-form-action";
import { deleteAccount, type DeleteState } from "./delete-actions";

export function DeleteAccount() {
  const [state, action, pending] = useFormAction<DeleteState>(deleteAccount, null);
  return (
    <details className="rounded-2xl bg-stone-50 p-4">
      <summary className="cursor-pointer font-semibold text-stone-700">Xoá tài khoản</summary>
      <form action={action} className="mt-3 flex flex-col gap-3">
        <p>
          Xoá vĩnh viễn hồ sơ, tin việc, thửa ruộng, đánh giá và thông báo của bạn. <b>Không khôi phục được.</b>
        </p>
        <label className="label" htmlFor="confirm">
          Gõ chữ <b>XOÁ</b> để xác nhận
        </label>
        <input id="confirm" name="confirm" className="input" autoComplete="off" />
        {state?.error && <p className="font-semibold text-red-700">{state.error}</p>}
        <button disabled={pending} className="min-h-13 rounded-full bg-red-700 px-5 text-lg font-bold text-white disabled:opacity-50">
          {pending ? "Đang xoá..." : "Xoá vĩnh viễn"}
        </button>
      </form>
    </details>
  );
}
