"use client";

import Link from "next/link";
import { startTransition, useState } from "react";
import { DateQuick } from "@/components/date-quick";
import { Ico } from "@/components/ico";
import { PhotoPicker, usePhotos } from "@/components/photo-picker";
import { formatDateVN } from "@/lib/constants";
import { formatPriceRange, formatQty, photoUrl } from "@/lib/market";
import { formatVND, parsePriceInput } from "@/lib/money";
import { useFormAction } from "@/lib/use-form-action";
import { sendOffer, type OfferState } from "../../actions";
import { PriceInput, QtyInput } from "../../form-parts";

export type OfferPlot = { id: string; name: string; harvest_date: string; expected_kg: number | null; seed_from: string | null; seed_times: number | null };
type Old = { price: number; kg: number; date: string; terms: string | null; plot: string | null; photos: string[] };

/** Chủ ruộng chào hàng: lấy từ thửa nào, bao nhiêu ký, muốn bán giá nào, hình lô hàng. */
export function SendOfferForm({ requestId, place, crop, listed, plots, today, from, old }: { requestId: string; place: string; crop: string; listed: { min: number | null; max: number | null }; plots: OfferPlot[]; today: string; from: string; old: Old | null }) {
  const [state, action, pending] = useFormAction<OfferState>(sendOffer, null);
  const [plot, setPlot] = useState<string>(old ? (old.plot ?? "") : (plots[0]?.id ?? ""));
  const [kept, setKept] = useState(old?.photos ?? []);
  const [price, setPrice] = useState<number | null>(old?.price ?? listed.max ?? listed.min);
  const photos = usePhotos(3);
  const pick = plots.find((x) => x.id === plot);
  const kg = old?.kg ?? (pick?.expected_kg ? Number(pick.expected_kg) : null);
  const ton = kg != null && kg >= 1000;
  const day = old?.date ?? (pick && pick.harvest_date > from ? pick.harvest_date : from);
  const max = listed.max ?? listed.min;
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        fd.delete("photo_pick");
        photos.photos.forEach((x, i) => fd.append("photos", x.blob, `lo-hang-${i + 1}.jpg`));
        startTransition(() => action(fd));
      }}
      className="card flex flex-col gap-5"
      aria-label="Chào hàng"
      data-testid="send-offer"
    >
      <h2 className="text-2xl leading-tight font-extrabold text-brand">{old ? "Sửa lời chào" : `Chào ${crop.toLowerCase()} của bạn`}</h2>
      <input type="hidden" name="request_id" value={requestId} />
      <input type="hidden" name="plot_id" value={plot} />
      {plots.length > 0 ? (
        <fieldset>
          <legend className="label">Hàng lấy từ thửa nào?</legend>
          <div className="flex flex-col gap-2">
            {[...plots, null].map((x) => (
              <button key={x?.id ?? "0"} type="button" aria-pressed={plot === (x?.id ?? "")} onClick={() => setPlot(x?.id ?? "")} className="flex min-h-14 flex-col justify-center rounded-2xl border border-stone-300 bg-white px-4 py-2 text-left leading-tight aria-pressed:border-2 aria-pressed:border-brand aria-pressed:bg-mint">
                <b className="text-lg">{x?.name ?? "Hàng khác, không ghi thửa"}</b>
                {x && <span className="text-stone-700">{[`Thu ${formatDateVN(x.harvest_date).toLowerCase()}`, x.expected_kg ? `ước ${formatQty(x.expected_kg)}` : null].filter(Boolean).join(", ")}</span>}
              </button>
            ))}
          </div>
          <p className="mt-2 text-stone-600">{plot ? "Bên mua coi được giống, phân, thuốc và hình ruộng của thửa này." : "Có ghi thửa thì bên mua coi được giống và lịch sử trồng, dễ trả giá tốt hơn."}</p>
          {pick && !pick.seed_from && !pick.seed_times && <p className="mt-2 rounded-2xl bg-amber-50 p-3 text-amber-950">Thửa này chưa ghi giống lấy ở đâu. <a href={`/ruong-cua-toi/${pick.id}`} className="font-semibold underline">Ghi thêm</a></p>}
        </fieldset>
      ) : (
        <p className="rounded-2xl bg-amber-50 p-3 text-amber-950">Bạn chưa ghi thửa nào trồng {crop.toLowerCase()}. Vẫn chào được, nhưng <Link href="/ruong-cua-toi" className="font-semibold underline">ghi thửa</Link> thì bên mua coi được giống và lịch sử trồng.</p>
      )}
      <QtyInput key={`q${plot}`} label="Bạn có bao nhiêu?" defaultValue={kg == null ? "" : ton ? String(Math.round(kg / 100) / 10).replace(".", ",") : Math.round(kg)} defaultTon={ton} />
      <div onInput={(e) => { const t = e.target as HTMLInputElement; if (t.name === "price") { const v = parsePriceInput(t.value); setPrice(typeof v === "number" ? v : null); } }}>
        <PriceInput name="price" label="Bạn muốn bán giá nào?" defaultValue={price} />
        <p className="mt-1 text-stone-700">Nơi này đang mua {formatPriceRange(listed.min, listed.max).replace(" đến ", " tới ")}.{price != null && max != null && price > max ? ` Bạn đang chào cao hơn ${formatVND(price - max)}, nói rõ hàng tốt chỗ nào nhé.` : ""}</p>
      </div>
      <div>
        <label className="label" htmlFor="pickup_date">Ngày nào có hàng?</label>
        <DateQuick key={`d${plot}`} label="Ngày có hàng" id="pickup_date" name="pickup_date" today={today} defaultValue={day} required />
      </div>
      <div>
        <span className="label">Hình lô hàng (tối đa 3)</span>
        {kept.length > 0 && (
          <div className="mb-2 grid grid-cols-3 gap-2">
            {kept.map((x, i) => (
              <div key={x} className="relative">
                <input type="hidden" name="photos_kept" value={x} />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={photoUrl(x)} alt={`Hình lô hàng ${i + 1}`} className="aspect-square w-full rounded-2xl object-cover" />
                <button type="button" onClick={() => setKept((c) => c.filter((y) => y !== x))} className="absolute top-1 right-1 h-9 w-9 rounded-full bg-white/90 text-lg font-bold" aria-label={`Bỏ hình ${i + 1}`}>✕</button>
              </div>
            ))}
          </div>
        )}
        {kept.length < 3 && <PhotoPicker state={photos} label="Chụp hàng" />}
      </div>
      <div>
        <label className="label" htmlFor="terms">Nói thêm về hàng (không bắt buộc)</label>
        <textarea id="terms" name="terms" rows={2} maxLength={500} className="input" defaultValue={old?.terms ?? ""} placeholder="Ví dụ: củ đều, mới nhổ, cân tại ruộng" />
      </div>
      {state?.msg && <p role="alert" className={state.ok ? "font-semibold text-green-800" : "font-semibold text-red-700"}>{state.msg}</p>}
      <button className="btn-primary" disabled={pending}><Ico e="🧺" /> {pending ? "Đang gửi..." : old ? "Lưu lời chào" : "Gửi lời chào hàng"}</button>
      <p className="text-stone-600">{place} coi hàng rồi hai bên mới chốt giá. Đừng chuyển tiền cho ai trước khi gặp.</p>
    </form>
  );
}
