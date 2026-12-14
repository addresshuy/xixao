"use client";

import { startTransition, useActionState, useState } from "react";
import { reportPrice, type ReportState } from "../actions";

type Crop = { value: string; icon: string; label: string; ref: string | null };

/** Báo giá: chọn loại, gõ giá (ngàn/ký), giống nếu muốn. */
export function ReportForm({ crops, preset, lastVariety }: { crops: Crop[]; preset: string | null; lastVariety: Record<string, string> }) {
  const [crop, setCrop] = useState(preset);
  const [state, action, pending] = useActionState<ReportState, FormData>(reportPrice, null);
  const cur = crops.find((c) => c.value === crop);

  return (
    <form
      onSubmit={(e) => {
        // Gửi qua startTransition để không mất loại đã chọn khi server báo lỗi
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => action(fd));
      }}
      className="flex flex-col gap-4"
    >
      <fieldset className="min-w-0">
        <legend className="label">Loại nông sản</legend>
        <div className="relative grid grid-cols-3 gap-2">
          {crops.map((c) => (
            <label
              key={c.value}
              className="relative flex min-h-20 cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-stone-200 bg-white p-2 text-center has-[:checked]:border-brand has-[:checked]:bg-mint"
            >
              <input type="radio" name="crop" value={c.value} required className="sr-only" checked={crop === c.value} onChange={() => setCrop(c.value)} />
              <span className="text-3xl" aria-hidden>{c.icon}</span>
              <span className="font-semibold leading-tight">{c.label}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <div>
        <label className="label" htmlFor="price">Giá thương lái mua hôm nay</label>
        <div className="flex items-center gap-2">
          <input id="price" name="price" inputMode="decimal" required className="input text-2xl font-bold" placeholder="7,2" />
          <span className="shrink-0 text-lg font-semibold">ngàn/ký</span>
        </div>
        <p className="mt-1 text-stone-600">Gõ 7,2 là 7.200đ/ký. Giá mua tại ruộng, vườn.</p>
        {cur?.ref && <p className="mt-1 font-semibold text-brand-dark">Bà con quanh đây đang báo khoảng {cur.ref}.</p>}
      </div>
      <div>
        <label className="label" htmlFor="variety">Giống (nếu biết)</label>
        <input id="variety" name="variety" maxLength={60} className="input" placeholder="VD: OM 18, ST25, Ri6..." key={crop ?? ""} defaultValue={crop ? lastVariety[crop] ?? "" : ""} />
      </div>
      {state?.error && <p className="font-semibold text-red-700" role="alert">{state.error}</p>}
      <button className="btn-primary" disabled={pending}>{pending ? "Đang gửi..." : "📣 Báo giá"}</button>
      <p className="text-sm text-stone-600">Bà con chỉ thấy giá và tên xã, không thấy tên bạn. Mỗi loại mỗi ngày tính 1 lần, báo lại thì sửa giá cũ.</p>
    </form>
  );
}
