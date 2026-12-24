"use client";

import { Ico } from "@/components/ico";
import { startTransition } from "react";
import { useFormAction } from "@/lib/use-form-action";
import { formatLoad, HAUL_VEHICLES, type Hauler } from "@/lib/haul";
import { saveHauler, type HaulState } from "../actions";

/** Hồ sơ xe: bật nhận chở hàng thuê, loại xe, chở tối đa, chạy trong bao xa, phụ bốc, bạt, giấy phép. */
export function HaulerForm({ h }: { h: Hauler }) {
  const [state, action, pending] = useFormAction<HaulState>(saveHauler, null);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => action(fd));
      }}
      className="flex flex-col gap-4"
      aria-label="Xe của tôi"
    >
      <label className="flex min-h-14 items-center gap-3 rounded-2xl bg-mint px-4 text-lg font-bold">
        <input type="checkbox" name="haul_on" defaultChecked={h.haul_on} className="h-7 w-7 accent-brand" />
        Tôi nhận chở hàng thuê
      </label>
      <fieldset>
        <legend className="label">Loại xe</legend>
        <div className="grid grid-cols-2 gap-2">
          {HAUL_VEHICLES.map((v) => (
            <label key={v.value} className="flex min-h-14 cursor-pointer items-center gap-2 rounded-2xl border border-stone-200 bg-white p-3 has-[:checked]:border-brand has-[:checked]:bg-mint">
              <input type="radio" name="haul_vehicle" value={v.value} defaultChecked={h.haul_vehicle === v.value} className="sr-only" />
              <span className="text-3xl" aria-hidden><Ico e={v.icon} /></span>
              <span className="font-bold">{v.label}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="grid grid-cols-2 gap-3">
        <label className="flex flex-col gap-1">
          <span className="label">Chở tối đa</span>
          <input name="capacity" className="input" defaultValue={formatLoad(h.haul_capacity_kg) ?? ""} placeholder="VD: 1,5 tấn" />
        </label>
        <label className="flex flex-col gap-1">
          <span className="label">Chạy trong (km)</span>
          <input name="radius" type="number" min={1} max={200} inputMode="numeric" className="input" defaultValue={h.haul_radius_km} />
        </label>
      </div>
      <fieldset className="flex flex-col gap-2">
        <legend className="label">Xe có</legend>
        <label className="flex min-h-13 items-center gap-3 rounded-2xl bg-stone-50 px-3 text-lg">
          <input type="checkbox" name="haul_helper" defaultChecked={h.haul_helper} className="h-6 w-6 accent-brand" /> Người phụ bốc xếp
        </label>
        <label className="flex min-h-13 items-center gap-3 rounded-2xl bg-stone-50 px-3 text-lg">
          <input type="checkbox" name="haul_cover" defaultChecked={h.haul_cover} className="h-6 w-6 accent-brand" /> Thùng có bạt che
        </label>
        <label className="flex min-h-13 items-center gap-3 rounded-2xl bg-stone-50 px-3 text-lg">
          <input type="checkbox" name="haul_permit" defaultChecked={h.haul_permit} className="h-6 w-6 accent-brand" /> Có giấy phép kinh doanh vận tải và phù hiệu xe
        </label>
        <p className="text-stone-600">Xe có phù hiệu được hiện trước cho chủ hàng. Bạn chỉ tick khi có thật, chủ hàng có thể hỏi xem giấy.</p>
      </fieldset>
      {state?.error && <p className="font-semibold text-red-700" role="alert">{state.error}</p>}
      {state?.ok && <p className="font-semibold text-brand-dark" role="status"><Ico e="✅" /> {state.ok}</p>}
      <button disabled={pending} className="min-h-14 rounded-full bg-brand text-xl font-bold text-white disabled:opacity-50">
        {pending ? "Đang lưu…" : "Lưu xe của tôi"}
      </button>
    </form>
  );
}
