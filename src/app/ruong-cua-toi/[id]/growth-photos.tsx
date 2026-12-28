"use client";

import { Plus } from "lucide-react";
import { startTransition, useState } from "react";
import { DateQuick } from "@/components/date-quick";
import { PhotoPicker, usePhotos } from "@/components/photo-picker";
import { formatDateVN } from "@/lib/constants";
import { photoUrl } from "@/lib/market";
import { useFormAction } from "@/lib/use-form-action";
import { addPlotPhoto, deletePlotPhoto, togglePlotPhoto, type SeedState } from "../seed-actions";

export type PlotPhoto = { id: string; path: string; note: string | null; taken_on: string; public: boolean };

/** Hình ruộng theo ngày: người mua coi cây lớn lên ra sao. Chủ ruộng tự chọn hình nào cho xem. */
export function GrowthPhotos({ plotId, today, list }: { plotId: string; today: string; list: PlotPhoto[] }) {
  const photos = usePhotos(3);
  const [key, setKey] = useState(0);
  const [state, action, pending] = useFormAction<SeedState>(async (prev, fd) => {
    const r = await addPlotPhoto(prev, fd);
    if (r?.ok) {
      photos.clear();
      setKey((k) => k + 1);
    }
    return r;
  }, null);
  return (
    <div className="flex flex-col gap-4" data-testid="growth-photos">
      <p className="text-stone-700">Mỗi lần ra ruộng chụp một tấm. Người mua coi được cây lớn lên từng ngày nên yên tâm hơn.</p>
      <form
        key={key}
        onSubmit={(e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          fd.delete("photo_pick");
          photos.photos.forEach((x, i) => fd.append("photos", x.blob, `ruong-${i + 1}.jpg`));
          startTransition(() => action(fd));
        }}
        className="card flex flex-col gap-4"
        aria-label="Thêm hình ruộng"
      >
        <input type="hidden" name="plot" value={plotId} />
        <PhotoPicker state={photos} label="Chụp ruộng" />
        <div>
          <span className="label">Chụp ngày nào?</span>
          <DateQuick label="Ngày chụp" name="taken_on" today={today} defaultValue={today} past required />
        </div>
        <label><span className="label">Ghi chú (không bắt buộc)</span><input name="note" className="input" maxLength={80} placeholder="Ví dụ: lá xanh, gốc to" /></label>
        <label className="flex min-h-13 items-center gap-3 rounded-2xl bg-stone-50 px-3 text-lg"><input type="checkbox" name="public" defaultChecked className="h-6 w-6 accent-brand" /> Cho người mua xem</label>
        {state?.error && <p className="font-semibold text-red-700" role="alert">{state.error}</p>}
        <button className="btn-primary" disabled={pending || !photos.photos.length}><Plus aria-hidden className="h-6 w-6" /> {pending ? "Đang lưu..." : "Lưu hình"}</button>
      </form>
      {list.map((p) => (
        <article key={p.id} className="card flex gap-3" data-testid="growth-photo">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={photoUrl(p.path)} alt={p.note ?? `Ruộng ${formatDateVN(p.taken_on)}`} loading="lazy" className="h-24 w-24 shrink-0 rounded-2xl object-cover" />
          <div className="min-w-0 flex-1">
            <b>{formatDateVN(p.taken_on)}</b>
            {p.note && <p>{p.note}</p>}
            <div className="flex flex-wrap gap-x-4">
              <form action={togglePlotPhoto}><input type="hidden" name="id" value={p.id} /><input type="hidden" name="on" value={p.public ? "0" : "1"} /><button className="min-h-11 text-left font-semibold text-brand underline">{p.public ? "Người mua thấy, tắt" : "Đang ẩn, cho thấy"}</button></form>
              <form action={deletePlotPhoto}><input type="hidden" name="id" value={p.id} /><button className="min-h-11 text-red-700 underline">Xoá</button></form>
            </div>
          </div>
        </article>
      ))}
    </div>
  );
}
