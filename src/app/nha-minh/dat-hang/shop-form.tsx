"use client";

import { Ico } from "@/components/ico";
import { startTransition } from "react";
import { useFormAction } from "@/lib/use-form-action";
import { openShop, type FamilyState } from "../actions";

export type ShopPlot = { id: string; name: string; label: string; icon: string; hint: string | null };

const box = "min-h-12 w-full rounded-xl border border-stone-300 bg-white px-3 text-lg";

/** Mở một đợt đặt hàng: chọn món từ ruộng nhà + vài món khác của bà con. */
export function ShopForm({ parent, plots, minDate, defaultDate }: { parent: string | null; plots: ShopPlot[]; minDate: string; defaultDate: string }) {
  const [state, action, pending] = useFormAction<FamilyState>(openShop, null);
  const extra = [0, 1, 2].map((n) => plots.length + n);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => action(fd));
      }}
      className="flex flex-col gap-4"
      aria-label="Mở đợt đặt hàng"
    >
      {parent && <input type="hidden" name="parent" value={parent} />}
      <label className="flex flex-col gap-1">
        <span className="font-semibold">Tên đợt hàng</span>
        <input name="title" className={box} defaultValue="Hàng quê nhà mình" maxLength={80} />
      </label>
      <div className="grid grid-cols-2 gap-2">
        <label className="flex flex-col gap-1">
          <span className="font-semibold">Ngày gửi xe lên</span>
          <input type="date" name="ship_date" className={box} min={minDate} defaultValue={defaultDate} required />
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-semibold">Nhận hàng ở đâu</span>
          <input name="pickup" className={box} placeholder="VD: nhà em ở Q.7" maxLength={80} />
        </label>
      </div>

      {plots.length > 0 && (
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-lg font-bold"><Ico e="🌾" /> Từ ruộng nhà</legend>
          <p className="text-sm text-stone-600">Người đặt sẽ thấy hành trình của thửa: ngày gieo, việc đã làm, ngày thu.</p>
          {plots.map((p, i) => (
            <div key={p.id} className="flex flex-col gap-2 rounded-2xl border border-stone-200 p-3" data-testid="shop-plot">
              <input type="hidden" name={`plotkey_${i}`} value={p.id} />
              <label className="flex items-center gap-2 text-lg font-semibold">
                <input type="checkbox" name={`on_${i}`} value="1" defaultChecked={plots.length === 1} className="h-6 w-6 accent-brand" />
                <Ico e={p.icon} /> {p.name}
              </label>
              <div className="grid grid-cols-[1fr_5rem_6rem] gap-2">
                <input name={`name_${i}`} aria-label={`Tên món ${p.name}`} defaultValue={p.label} className={box} maxLength={60} />
                <input name={`unit_${i}`} aria-label={`Đơn vị ${p.name}`} defaultValue="ký" className={box} maxLength={20} />
                <input name={`price_${i}`} aria-label={`Giá ${p.name}`} inputMode="decimal" placeholder="ngàn" className={box} />
              </div>
              {p.hint && <p className="text-sm text-stone-600">Giá quanh nhà: {p.hint}</p>}
            </div>
          ))}
        </fieldset>
      )}

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-lg font-bold"><Ico e="🧺" /> Món khác (của bà con trong xóm)</legend>
        {extra.map((i, n) => (
          <div key={i} className="grid grid-cols-[1fr_5rem_6rem] gap-2 rounded-2xl bg-stone-50 p-2">
            <input name={`name_${i}`} aria-label={`Món khác ${n + 1}`} placeholder="VD: Trứng vịt" className={box} maxLength={60} />
            <input name={`unit_${i}`} aria-label={`Đơn vị món khác ${n + 1}`} defaultValue="ký" className={box} maxLength={20} />
            <input name={`price_${i}`} aria-label={`Giá món khác ${n + 1}`} inputMode="decimal" placeholder="ngàn" className={box} />
            <input name={`seller_${i}`} aria-label={`Của ai, món khác ${n + 1}`} placeholder="Của ai (VD: cô Năm)" className={`${box} col-span-3`} maxLength={60} />
          </div>
        ))}
      </fieldset>
      <p className="text-sm text-stone-600">Giá gõ theo ngàn: 28 là 28.000đ. Tối đa 8 món một đợt. Mở đợt mới thì đợt cũ tự đóng.</p>
      {state?.error && <p className="font-semibold text-red-700" role="alert">{state.error}</p>}
      <button disabled={pending} className="min-h-14 rounded-full bg-brand text-xl font-bold text-white disabled:opacity-60">
        {pending ? "Đang mở…" : "Mở trang đặt hàng"}
      </button>
    </form>
  );
}
