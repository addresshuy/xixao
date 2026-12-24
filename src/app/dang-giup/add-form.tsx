"use client";

import { Ico } from "@/components/ico";
import { startTransition } from "react";
import { useFormAction } from "@/lib/use-form-action";
import { addHelped, type HelpState } from "./actions";

/** Thêm cô chú nhờ mình đăng giùm. Không cần cô chú có điện thoại thông minh. */
export function AddHelpedForm({ defaultCommune, full }: { defaultCommune: string; full: boolean }) {
  const [state, action, pending] = useFormAction<HelpState>(addHelped, null);
  if (full)
    return <p className="rounded-2xl bg-stone-100 p-3 text-stone-700">Bạn đã lo giùm đủ số người. Tổ trưởng cần lo nhiều hơn thì nhờ quản trị mở thêm nhé.</p>;
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        const form = e.currentTarget;
        startTransition(async () => {
          await action(fd);
          form.reset();
        });
      }}
      className="flex flex-col gap-3 rounded-2xl border border-stone-200 bg-white p-4"
      aria-label="Thêm người nhờ đăng giùm"
    >
      <p className="text-lg font-bold"><Ico e="➕" /> Thêm cô chú nhờ đăng giùm</p>
      <label className="label" htmlFor="hp_name">Tên gọi</label>
      <input id="hp_name" name="full_name" required maxLength={60} className="input" placeholder="VD: Cô Sáu Lành" />
      <label className="label" htmlFor="hp_rel">Là gì của bạn? (không bắt buộc)</label>
      <input id="hp_rel" name="relation" maxLength={60} className="input" placeholder="VD: Hàng xóm, má vợ" />
      <label className="label" htmlFor="hp_phone">Số điện thoại cô chú (nếu muốn người ta gọi thẳng)</label>
      <input id="hp_phone" name="phone" inputMode="tel" maxLength={15} className="input" placeholder="09..." />
      <label className="label" htmlFor="hp_commune">Xã</label>
      <input id="hp_commune" name="commune" defaultValue={defaultCommune} maxLength={80} className="input" />
      <label className="flex items-start gap-3 rounded-xl bg-amber-50 p-3">
        <input type="checkbox" name="consent" value="1" required className="mt-1 h-6 w-6 shrink-0" />
        <span>
          <b>Tôi đã hỏi ý cô chú.</b> Cô chú đồng ý cho tôi đăng tin giùm và cho người khác thấy tên (và số điện thoại nếu tôi ghi).
        </span>
      </label>
      {state?.error && <p className="font-semibold text-red-700" role="alert">{state.error}</p>}
      {state?.ok && <p className="font-semibold text-brand-dark" role="status">{state.ok}</p>}
      <button disabled={pending} className="min-h-14 rounded-2xl bg-brand text-lg font-bold text-white disabled:opacity-50">
        {pending ? "Đang lưu..." : "Lưu"}
      </button>
    </form>
  );
}
