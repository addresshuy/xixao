"use client";

import { useFormAction } from "@/lib/use-form-action";
import { chooseHamlet, type HamletState } from "../actions";

/** Xem ấp khác cùng xã (thường là bấm link mời): một nút để vào ấp này. */
export function JoinHamlet({ hamletId, name }: { hamletId: string; name: string }) {
  const [state, action, pending] = useFormAction<HamletState>(chooseHamlet, null);
  return (
    <form action={action} className="flex flex-col gap-1 rounded-2xl bg-amber-50 p-4">
      <input type="hidden" name="hamlet_id" value={hamletId} />
      <p className="text-amber-950">Nhà bạn ở {name}?</p>
      <button className="btn-primary" disabled={pending}>{pending ? "Đang lưu..." : `Nhà mình ở ${name}`}</button>
      {state?.error && <p className="font-semibold text-red-700">{state.error}</p>}
    </form>
  );
}
