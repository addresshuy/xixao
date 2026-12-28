"use client";

import { Ico } from "@/components/ico";
import { DateQuick } from "@/components/date-quick";
import { Review, type ReviewRow } from "@/components/review";
import { ForPersonBox } from "@/components/for-person-box";
import type { ForPerson } from "@/lib/help";

import { startTransition, useEffect, useState } from "react";
import { useFormAction } from "@/lib/use-form-action";
import { LocationPicker } from "@/components/location-picker";
import { shrinkImage } from "@/lib/shrink-image";
import { createListing, type FormState } from "../actions";
import { VoiceTextarea } from "../../dang-viec/voice-input";
import { formatDateFull } from "@/lib/constants";
import { lunarShort } from "@/lib/lunar";
import { cropLabel, formatPricePerKg, QUALITY } from "@/lib/market";
import { parsePriceInput } from "@/lib/money";
import { usePhotos } from "@/components/photo-picker";
import { SeedFields } from "@/components/seed-fields";
import { hasSeed, seedTimes, type Seed } from "@/lib/seed";
import { CropPicker, PriceInput, QtyInput, QualityPicker } from "../form-parts";

export type ListingPrefill = {
  plotId: string | null;
  plotName: string | null;
  crop: string | null;
  cropOther: string | null;
  variety: string | null;
  seed: Seed;
  qtyKg: number | null;
  price: number | null;
  readyFrom: string;
  commune: string;
  lat: number | null;
  lng: number | null;
};

export function ListingForm({ p, today, refs, forPerson = null }: { p: ListingPrefill; today: string; refs?: Record<string, string>; forPerson?: ForPerson | null }) {
  const [state, action, pending] = useFormAction<FormState>(createListing, null);
  const [photos, setPhotos] = useState<{ blob: Blob; url: string }[]>([]);
  const [photoMsg, setPhotoMsg] = useState<string | null>(null);
  useEffect(() => () => photos.forEach((x) => URL.revokeObjectURL(x.url)), [photos]);
  const seedPhotos = usePhotos(3);
  const [rows, setRows] = useState<ReviewRow[] | null>(null);
  const readBack = (fd: FormData): ReviewRow[] => {
    const get = (k: string) => String(fd.get(k) ?? "").trim();
    const price = parsePriceInput(get("price"));
    const day = (iso: string) => `${formatDateFull(iso)} (${lunarShort(iso)})`;
    const min = get("min_order");
    return [
      { label: "Đăng giúp", value: forPerson?.name },
      { label: "Bán", value: [cropLabel(get("crop"), get("crop_other")), get("variety")].filter(Boolean).join(", "), big: true },
      { label: "Giống lấy ở", value: get("seed_from") },
      { label: "Trồng vụ thứ mấy", value: seedTimes(Number(get("seed_times")))?.label },
      { label: "Lượng giống", value: get("seed_kg") && `${get("seed_kg")} ký` },
      { label: "Có", value: `${get("quantity")} ${get("qty_unit") === "tan" ? "tấn" : "ký"}` },
      { label: "Giá", value: typeof price === "number" ? formatPricePerKg(price) : "Thương lượng", big: true },
      { label: "Có hàng từ", value: get("ready_from") && day(get("ready_from")) },
      { label: "Bán tới", value: get("ready_to") && day(get("ready_to")) },
      { label: "Hàng của bạn", value: QUALITY.filter((q) => fd.getAll("quality").includes(q.value)).map((q) => q.label).join("\n") || "Chưa chọn gì" },
      { label: "Ảnh", value: photos.length ? `${photos.length} ảnh` : "Chưa có ảnh" },
      { label: "Mỗi lần bán ít nhất", value: min && `${min} ${get("min_order_unit") === "tan" ? "tấn" : "ký"}` },
      { label: "Hàng ở xã", value: get("commune") },
      { label: "Ghi chú", value: get("note") },
    ];
  };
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
        if (!rows) return setRows(readBack(fd));
        fd.delete("photo_pick");
        photos.forEach((x, i) => fd.append("photos", x.blob, `anh-${i + 1}.jpg`));
        seedPhotos.photos.forEach((x, i) => fd.append("seed_photos", x.blob, `giong-${i + 1}.jpg`));
        startTransition(() => action(fd));
      }}
    >
      {rows && (
        <Review rows={rows} submit="Đăng bán" pending={pending} error={state?.error} onEdit={() => setRows(null)}>
          <p className="text-stone-600">App không giữ tiền. Bạn chỉ giao hàng khi đã thoả thuận rõ giá và cách trả tiền.</p>
        </Review>
      )}
      <div hidden={!!rows} className="flex flex-col gap-6 [&[hidden]]:hidden">
      {forPerson && <ForPersonBox person={forPerson} back="/cho/ban" />}
      {p.plotId && <input type="hidden" name="plot_id" value={p.plotId} />}
      <CropPicker defaultCrop={p.crop} defaultOther={p.cropOther} refs={refs} />
      <div>
        <label className="label" htmlFor="variety">Giống / loại (không bắt buộc)</label>
        <input id="variety" name="variety" className="input" placeholder="Ví dụ: OM18, ST25, Mít Thái" defaultValue={p.variety ?? ""} maxLength={60} />
      </div>

      <details className="card" open={hasSeed(p.seed)} data-testid="seed-box">
        <summary className="flex min-h-12 cursor-pointer items-center text-lg font-semibold text-brand">Giống lấy ở đâu, trồng mấy vụ rồi?</summary>
        <p className="pb-3 text-stone-600">Không bắt buộc. Chợ, siêu thị hay hỏi phần này trước khi trả giá.</p>
        <SeedFields seed={p.seed} photos={seedPhotos} />
      </details>

      <QtyInput
        label="Có bao nhiêu?"
        defaultValue={p.qtyKg != null ? (ton ? String(Math.round(p.qtyKg / 100) / 10).replace(".", ",") : Math.round(p.qtyKg)) : ""}
        defaultTon={ton}
        hint={p.qtyKg != null ? "Điền sẵn theo sản lượng ước tính của thửa, bạn sửa lại cho đúng nhé." : undefined}
      />
      <PriceInput name="price" label="Giá muốn bán" defaultValue={p.price} hint="Gõ 8 là 8.000đ một ký. Để trống nếu muốn thương lượng." />

      <div>
        <label className="label" htmlFor="ready_from">Có hàng từ ngày nào?</label>
        <DateQuick label="Có hàng từ ngày" id="ready_from" name="ready_from" today={today} defaultValue={p.readyFrom} required />
      </div>
      <div>
        <label className="label" htmlFor="ready_to">Bán tới ngày nào?</label>
        <DateQuick label="Bán tới ngày" id="ready_to" name="ready_to" today={today} optional="Bán tới hết" />
      </div>

      <QualityPicker
        name="quality"
        legend="Hàng của bạn có gì?"
        hint="Chỉ chọn điều đúng với hàng này. Người mua sẽ kiểm tra khi tới cân."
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
              <span className="text-4xl" aria-hidden><Ico e="📷" /></span>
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
      <LocationPicker defaultLat={p.lat} defaultLng={p.lng} title="Chỗ lấy hàng" hint="Để chợ, bách hoá gần bạn thấy tin trước." />

      <div>
        <span className="label">Ghi chú (bấm <Ico e="🎤" /> để nói)</span>
        <VoiceTextarea name="note" placeholder="Ví dụ: lúa đã gặt, đường xe tải vô tới ruộng" />
      </div>

      <button className="btn-primary" disabled={pending}>
        Xem lại rồi đăng
      </button>
      </div>
    </form>
  );
}
