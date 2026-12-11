"use client";

import { startTransition, useActionState, useState } from "react";
import { LocationPicker } from "@/components/location-picker";
import { CROPS, defaultHarvest, findCrop } from "@/lib/crops";
import { createPlot, type PlotFormState } from "../actions";

export function PlotForm({
  today,
  defaultLat,
  defaultLng,
}: {
  today: string;
  defaultLat: number | null;
  defaultLng: number | null;
}) {
  const [state, action, pending] = useActionState<PlotFormState, FormData>(createPlot, null);
  const [cropValue, setCropValue] = useState<string | null>(null);
  const [start, setStart] = useState(today);
  const [harvest, setHarvest] = useState("");
  const [harvestEdited, setHarvestEdited] = useState(false);
  const crop = cropValue ? findCrop(cropValue) : undefined;

  // Tự tính ngày thu hoạch theo lịch mẫu, trừ khi chủ ruộng đã tự chỉnh.
  const autoHarvest = crop && start ? defaultHarvest(crop, start) : "";
  const shownHarvest = harvestEdited ? harvest : autoHarvest;

  return (
    <form
      action={action}
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => action(fd));
      }}
      className="flex flex-col gap-5"
    >
      <fieldset>
        <legend className="label">1. Trồng cây gì?</legend>
        <div className="grid grid-cols-2 gap-3">
          {CROPS.map((c) => (
            <label
              key={c.value}
              className="flex cursor-pointer flex-col items-center gap-1 rounded-2xl border-2 border-stone-200 bg-white p-3 text-center has-[:checked]:border-green-700 has-[:checked]:bg-green-50"
            >
              <input
                type="radio"
                name="crop"
                value={c.value}
                className="sr-only"
                required
                onChange={() => setCropValue(c.value)}
              />
              <span className="text-4xl">{c.icon}</span>
              <span className="font-semibold leading-tight">{c.label}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <div>
        <label className="label" htmlFor="name">2. Đặt tên thửa</label>
        <input id="name" name="name" className="input" placeholder="Ví dụ: Ruộng sau nhà" maxLength={60} />
      </div>

      <div>
        <span className="label">3. Diện tích</span>
        <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-3">
          <input name="area" inputMode="decimal" className="input" placeholder="Ví dụ: 5" />
          <select name="area_unit" className="input w-28" defaultValue="cong">
            <option value="cong">công</option>
            <option value="ha">ha</option>
            <option value="m2">m²</option>
          </select>
        </div>
        <p className="mt-1 text-stone-600">1 công khoảng 1.000 m² (công tầm lớn khoảng 1.300 m²).</p>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label" htmlFor="start_date">4. {crop?.startLabel ?? "Ngày xuống giống"}</label>
          <input id="start_date" name="start_date" type="date" className="input" value={start} onChange={(e) => setStart(e.target.value)} required />
        </div>
        <div>
          <label className="label" htmlFor="harvest_date">Dự kiến thu hoạch</label>
          <input
            id="harvest_date"
            name="harvest_date"
            type="date"
            className="input"
            min={start}
            value={shownHarvest}
            onChange={(e) => {
              setHarvest(e.target.value);
              setHarvestEdited(true);
            }}
            required
          />
        </div>
      </div>
      {crop && (
        <p className="-mt-3 rounded-xl bg-amber-50 p-3 text-amber-900">
          {crop.icon} {crop.label} thường thu hoạch sau {crop.harvestDays[0]}–{crop.harvestDays[1]} ngày. Bạn chỉnh lại ngày cho đúng giống của mình nhé.
        </p>
      )}

      <LocationPicker
        defaultLat={defaultLat}
        defaultLng={defaultLng}
        title="📍 Thửa ở đâu?"
        hint="Mặc định là vị trí trong hồ sơ. Chọn trên bản đồ nếu thửa này ở chỗ khác."
      />

      <div>
        <label className="label" htmlFor="note">Ghi chú (không bắt buộc)</label>
        <textarea id="note" name="note" rows={2} className="input" placeholder="Ví dụ: giống OM18, ruộng gò" />
      </div>

      {state?.error && <p className="font-semibold text-red-700">{state.error}</p>}
      <button className="btn-primary" disabled={pending}>
        {pending ? "Đang lưu..." : "Lưu và xem kế hoạch"}
      </button>
    </form>
  );
}
