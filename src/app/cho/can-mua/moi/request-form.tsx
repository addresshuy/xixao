"use client";

import { Ico } from "@/components/ico";
import { startTransition, useState } from "react";
import { useFormAction } from "@/lib/use-form-action";
import { DateQuick } from "@/components/date-quick";
import { Review, type ReviewRow } from "@/components/review";
import { formatDateFull } from "@/lib/constants";
import { lunarShort } from "@/lib/lunar";
import { parsePriceInput } from "@/lib/money";
import { LocationPicker } from "@/components/location-picker";
import { cropLabel, FREQUENCIES, QUALITY } from "@/lib/market";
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
  const [state, action, pending] = useFormAction<FormState>(createRequest, null);
  const [rows, setRows] = useState<ReviewRow[] | null>(null);
  const readBack = (fd: FormData): ReviewRow[] => {
    const get = (k: string) => String(fd.get(k) ?? "").trim();
    const day = (iso: string) => `${formatDateFull(iso)} (${lunarShort(iso)})`;
    const [lo, hi] = [parsePriceInput(get("price_min")), parsePriceInput(get("price_max"))].map((n) => (typeof n === "number" ? `${n.toLocaleString("vi-VN")}đ` : null));
    return [
      { label: "Cần mua", value: [cropLabel(get("crop"), get("crop_other")), get("variety")].filter(Boolean).join(", "), big: true },
      { label: "Số lượng", value: `${get("quantity")} ${get("qty_unit") === "tan" ? "tấn" : "ký"}` },
      { label: "Trả", value: lo || hi ? `${[lo, hi].filter(Boolean).join(" tới ")} một ký` : "Thương lượng", big: true },
      { label: "Mua kiểu", value: FREQUENCIES.find((f) => f.value === get("frequency"))?.label },
      { label: "Cần từ", value: get("need_from") && day(get("need_from")) },
      { label: "Tới", value: get("need_to") && day(get("need_to")) },
      { label: "Hàng phải", value: QUALITY.filter((q) => fd.getAll("quality_req").includes(q.value)).map((q) => q.label).join("\n") },
      { label: "Tiêu chuẩn khi cân", value: get("quality_note") },
      { label: "Mua ở đâu", value: `Quanh ${get("commune")}, trong ${get("radius_km")} cây số` },
      { label: "Ghi chú", value: get("note") },
    ];
  };
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        if (!rows) return setRows(readBack(fd));
        startTransition(() => action(fd));
      }}
    >
      {rows && <Review rows={rows} submit="Đăng tin cần mua" pending={pending} error={state?.error} onEdit={() => setRows(null)} />}
      <div hidden={!!rows} className="flex flex-col gap-6 [&[hidden]]:hidden">
      <CropPicker defaultCrop={defaultCrop} defaultOther={defaultOther} />
      <div>
        <label className="label" htmlFor="variety">Giống / loại (không bắt buộc)</label>
        <input id="variety" name="variety" className="input" placeholder="Ví dụ: OM18, ST25, Mít Thái" maxLength={60} />
      </div>
      <QtyInput label="Cần mua bao nhiêu?" defaultTon />
      <div className="flex flex-col gap-3">
        <PriceInput name="price_min" label="Giá thấp nhất" />
        <PriceInput name="price_max" label="Giá cao nhất" />
      </div>
      <p className="-mt-3 text-stone-600">Gõ 8 là 8.000đ một ký. Để trống nếu muốn thương lượng.</p>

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

      <div>
        <label className="label" htmlFor="need_from">Cần từ ngày nào?</label>
        <DateQuick label="Cần từ ngày" id="need_from" name="need_from" today={today} defaultValue={today} required />
      </div>
      <div>
        <label className="label" htmlFor="need_to">Mua tới ngày nào?</label>
        <DateQuick label="Mua tới ngày" id="need_to" name="need_to" today={today} optional="Chưa biết" />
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
        <label className="label" htmlFor="radius_km">Mua xa nhất mấy cây số?</label>
        <input id="radius_km" name="radius_km" type="number" min={1} max={300} inputMode="numeric" className="input" defaultValue={radius} />
      </div>
      <LocationPicker defaultLat={lat} defaultLng={lng} title="Chỗ thu mua / kho" hint="App báo cho chủ ruộng đang trồng loại này trong khoảng đó." />

      <div>
        <span className="label">Ghi chú (bấm <Ico e="🎤" /> để nói)</span>
        <VoiceTextarea name="note" placeholder="Ví dụ: có xe tới tận ruộng, trả tiền mặt khi cân" />
      </div>

      <button className="btn-primary" disabled={pending}>
        Xem lại rồi đăng
      </button>
      </div>
    </form>
  );
}
