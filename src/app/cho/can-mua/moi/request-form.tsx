"use client";

import { startTransition, useActionState } from "react";
import { LocationPicker } from "@/components/location-picker";
import { FREQUENCIES } from "@/lib/market";
import { createRequest, type FormState } from "../../actions";
import { VoiceTextarea } from "../../../dang-viec/voice-input";
import { CropPicker, PriceInput, QtyInput, QualityPicker } from "../../form-parts";

export function RequestForm({
  today,
  commune,
  lat,
  lng,
  radius,
  defaultCrop,
  defaultOther = null,
}: {
  today: string;
  commune: string;
  lat: number | null;
  lng: number | null;
  radius: number;
  defaultCrop: string | null;
  defaultOther?: string | null;
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(createRequest, null);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => action(fd));
      }}
      className="flex flex-col gap-5"
    >
      <CropPicker defaultCrop={defaultCrop} defaultOther={defaultOther} />
      <div>
        <label className="label" htmlFor="variety">Giống / loại (không bắt buộc)</label>
        <input id="variety" name="variety" className="input" placeholder="Ví dụ: OM18, ST25, Mít Thái" maxLength={60} />
      </div>
      <QtyInput label="Cần mua bao nhiêu?" defaultTon />
      <div className="grid grid-cols-2 gap-3">
        <PriceInput name="price_min" label="Giá từ" />
        <PriceInput name="price_max" label="Đến" />
      </div>
      <p className="-mt-3 text-stone-600">Gõ 8 là 8.000đ/ký. Để trống nếu muốn thương lượng.</p>

      <fieldset>
        <legend className="label">Mua một lần hay lấy lâu dài?</legend>
        <div className="flex flex-wrap gap-2">
          {FREQUENCIES.map((f, i) => (
            <label key={f.value} className="cursor-pointer rounded-full bg-mint px-4 py-2 font-semibold text-brand-dark has-[:checked]:bg-brand has-[:checked]:text-white">
              <input type="radio" name="frequency" value={f.value} defaultChecked={i === 0} className="sr-only" />
              {f.label}
            </label>
          ))}
        </div>
      </fieldset>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label" htmlFor="need_from">Cần từ ngày</label>
          <input id="need_from" name="need_from" type="date" min={today} defaultValue={today} className="input" required />
        </div>
        <div>
          <label className="label" htmlFor="need_to">Tới ngày</label>
          <input id="need_to" name="need_to" type="date" min={today} className="input" />
        </div>
      </div>

      <QualityPicker name="quality_req" legend="Yêu cầu bắt buộc về chất lượng" hint="Chỉ chọn những gì bạn thật sự cần. Chọn nhiều quá thì ít người bán được." />
      <div>
        <label className="label" htmlFor="quality_note">Tiêu chuẩn khi cân (không bắt buộc)</label>
        <textarea id="quality_note" name="quality_note" rows={2} maxLength={500} className="input" placeholder="Ví dụ: độ ẩm dưới 17%, trái từ 8 ký, không dập, không sâu" />
      </div>

      <div>
        <label className="label" htmlFor="commune">Thu mua quanh xã</label>
        <input id="commune" name="commune" className="input" defaultValue={commune} required />
      </div>
      <div>
        <label className="label" htmlFor="radius_km">Mua trong bán kính (km)</label>
        <input id="radius_km" name="radius_km" type="number" min={1} max={300} inputMode="numeric" className="input" defaultValue={radius} />
      </div>
      <LocationPicker defaultLat={lat} defaultLng={lng} title="📍 Chỗ thu mua / kho" hint="App báo cho chủ ruộng đang trồng loại này trong bán kính trên." />

      <div>
        <span className="label">Ghi chú (bấm 🎤 để nói)</span>
        <VoiceTextarea name="note" placeholder="Ví dụ: có xe tới tận ruộng, trả tiền mặt khi cân" />
      </div>

      {state?.error && <p className="font-semibold text-red-700">{state.error}</p>}
      <button className="btn-primary" disabled={pending}>
        {pending ? "Đang đăng..." : "Đăng tin cần mua"}
      </button>
    </form>
  );
}
