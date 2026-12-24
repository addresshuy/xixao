"use client";

import { useFormAction } from "@/lib/use-form-action";
import { createGroup, type SwapState } from "../../actions";

export function GroupForm({ people }: { people: { id: string; name: string }[] }) {
  const [state, action, pending] = useFormAction<SwapState>(createGroup, null);
  return (
    <form action={action} className="flex flex-col gap-4">
      <label className="flex flex-col gap-1">
        <span className="label">Tên nhóm</span>
        <input name="name" className="input" placeholder="Ví dụ: Nhóm cấy đầu kênh" maxLength={60} required />
      </label>
      <fieldset className="flex flex-col gap-2">
        <legend className="label">Đổi công với nhà nào? (tối đa 11 nhà)</legend>
        {people.length === 0 && <p className="text-stone-600">Ấp mình chưa có ai khác trên app. Mời hàng xóm vào trước nhé.</p>}
        {people.map((p) => (
          <label key={p.id} className="flex min-h-13 cursor-pointer items-center gap-3 rounded-2xl border border-stone-200 px-3 text-lg font-semibold has-[:checked]:border-brand has-[:checked]:bg-mint">
            <input type="checkbox" name="members" value={p.id} className="h-6 w-6 accent-green-700" />
            {p.name}
          </label>
        ))}
      </fieldset>
      <button className="btn-primary" disabled={pending}>{pending ? "Đang lập..." : "Lập nhóm"}</button>
      {state?.msg && <p className="font-semibold text-red-700">{state.msg}</p>}
    </form>
  );
}
