"use client";

import { ForPersonBox } from "@/components/for-person-box";
import type { ForPerson } from "@/lib/help";

import { startTransition, useActionState, useEffect, useState } from "react";
import { LocationPicker } from "@/components/location-picker";
import { shrinkImage } from "@/lib/shrink-image";
import { createListing, type FormState } from "../actions";
import { VoiceTextarea } from "../../dang-viec/voice-input";
import { CropPicker, PriceInput, QtyInput, QualityPicker } from "../form-parts";

export type ListingPrefill = {
  plotId: string | null;
  plotName: string | null;
  crop: string | null;
  cropOther: string | null;
  variety: string | null;
  qtyKg: number | null;
  price: number | null;
  readyFrom: string;
  commune: string;
  lat: number | null;
  lng: number | null;
  quality: string[];
};

export function ListingForm({ p, today, refs, forPerson = null }: { p: ListingPrefill; today: string; refs?: Record<string, string>; forPerson?: ForPerson | null }) {
  const [state, action, pending] = useActionState<FormState, FormData>(createListing, null);
  const [photos, setPhotos] = useState<{ blob: Blob; url: string }[]>([]);
  const [photoMsg, setPhotoMsg] = useState<string | null>(null);
  useEffect(() => () => photos.forEach((x) => URL.revokeObjectURL(x.url)), [photos]);
  const ton = (p.qtyKg ?? 0) >= 1000;

  async function pick(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []).slice(0, 3 - photos.length);
    e.target.value = "";
    const out: { blob: Blob; url: string }[] = [];
    for (const f of files) {
      try {
        const blob = await shrinkImage(f, 1280, 0.8);
        out.push({ blob, url: URL.createObjectURL(blob) });
      } catch {
        setPhotoMsg("Có ảnh chưa đọc được, bạn chụp lại thử nhé.");
      }
    }
    setPhotos((cur) => [...cur, ...out].slice(0, 3));
  }

  return (
    <form
      onSubmit={(e) => {
        // Gửi qua startTransition để React không xoá dữ liệu đã nhập khi server báo lỗi.
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        fd.delete("photo_pick");
        photos.forEach((x, i) => fd.append("photos", x.blob, `anh-${i + 1}.jpg`));
        startTransition(() => action(fd));
      }}
      className="flex flex-col gap-5"
    >
      {forPerson && <ForPersonBox person={forPerson} back="/cho/ban" />}
      {p.plotId && <input type="hidden" name="plot_id" value={p.plotId} />}
      <CropPicker defaultCrop={p.crop} defaultOther={p.cropOther} refs={refs} />
      <div>
        <label className="label" htmlFor="variety">Giống / loại (không bắt buộc)</label>
        <input id="variety" name="variety" className="input" placeholder="Ví dụ: OM18, ST25, Mít Thái" defaultValue={p.variety ?? ""} maxLength={60} />
      </div>

      <QtyInput
        label="Có bao nhiêu?"
        defaultValue={p.qtyKg != null ? (ton ? String(Math.round(p.qtyKg / 100) / 10).replace(".", ",") : Math.round(p.qtyKg)) : ""}
        defaultTon={ton}
        hint={p.qtyKg != null ? "Điền sẵn theo sản lượng ước tính của thửa, bạn sửa lại cho đúng nhé." : undefined}
      />
      <PriceInput name="price" label="Giá muốn bán" defaultValue={p.price} hint="Gõ 8 là 8.000đ/ký. Để trống nếu muốn thương lượng." />

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label" htmlFor="ready_from">Có hàng từ ngày</label>
          <input id="ready_from" name="ready_from" type="date" className="input" defaultValue={p.readyFrom} required />
        </div>
        <div>
          <label className="label" htmlFor="ready_to">Bán tới ngày</label>
          <input id="ready_to" name="ready_to" type="date" min={today} className="input" />
        </div>
      </div>

      <QualityPicker
        name="quality"
        legend="Hàng của bạn có gì?"
        hint="Chọn đúng sự thật. Thương lái sẽ kiểm tra khi tới cân, nói sai dễ bị báo cáo."
        defaults={p.quality}
      />

      <fieldset>
        <legend className="label">Ảnh hàng thật (tối đa 3)</legend>
        <div className="grid grid-cols-3 gap-2">
          {photos.map((x, i) => (
            <div key={x.url} className="relative">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={x.url} alt={`Ảnh ${i + 1}`} className="aspect-square w-full rounded-2xl object-cover" />
              <button
                type="button"
                onClick={() => setPhotos((cur) => cur.filter((y) => y !== x))}
                className="absolute top-1 right-1 h-9 w-9 rounded-full bg-white/90 text-lg font-bold"
                aria-label={`Bỏ ảnh ${i + 1}`}
              >
                ✕
              </button>
            </div>
          ))}
          {photos.length < 3 && (
            <label className="flex aspect-square cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-stone-400 bg-white text-center">
              <span className="text-4xl" aria-hidden>📷</span>
              <span className="font-semibold">Thêm ảnh</span>
              <input name="photo_pick" type="file" accept="image/*" multiple className="sr-only" onChange={pick} />
            </label>
          )}
        </div>
        <p className="mt-1 text-stone-600">Chụp gần, đủ sáng. Tin có ảnh dễ bán hơn.</p>
        {photoMsg && <p className="font-semibold text-red-700">{photoMsg}</p>}
      </fieldset>

      <QtyInput name="min_order" label="Mỗi lần bán ít nhất (không bắt buộc)" required={false} />

      <div>
        <label className="label" htmlFor="commune">Hàng ở xã</label>
        <input id="commune" name="commune" className="input" defaultValue={p.commune} required />
      </div>
      <LocationPicker defaultLat={p.lat} defaultLng={p.lng} title="📍 Chỗ lấy hàng" hint="Để thương lái gần bạn thấy tin trước." />

      <div>
        <span className="label">Ghi chú (bấm 🎤 để nói)</span>
        <VoiceTextarea name="note" placeholder="Ví dụ: lúa đã gặt, đường xe tải vô tới ruộng" />
      </div>

      {state?.error && <p className="font-semibold text-red-700">{state.error}</p>}
      <button className="btn-primary" disabled={pending}>
        {pending ? "Đang đăng..." : "Đăng bán"}
      </button>
      <p className="text-center text-stone-600">App không giữ tiền. Bạn chỉ giao hàng khi đã thoả thuận rõ giá và cách trả tiền.</p>
    </form>
  );
}
