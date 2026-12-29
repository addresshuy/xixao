"use client";

import { startTransition, useState } from "react";
import { rateOffer, type RateState } from "@/app/cho/actions";
import { Ico } from "@/components/ico";
import { rateTags, type RateAbout } from "@/lib/reviews";
import { useFormAction } from "@/lib/use-form-action";

export type MyRating = { stars: number; comment: string | null; tags: string[] };

/** Đánh giá bên kia sau khi xong đơn: chọn sao, chọn điều đúng, viết thêm nếu muốn. */
export function RateForm({ offerId, toId, name, about, mine }: { offerId: string; toId: string; name: string; about: RateAbout; mine: MyRating | null }) {
  const [stars, setStars] = useState(mine?.stars ?? 0);
  const [state, action, pending] = useFormAction<RateState>(rateOffer, null);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => action(fd));
      }}
      className="flex flex-col gap-3 rounded-3xl border border-amber-300 bg-amber-50 p-4"
      data-testid="deal-rate"
      aria-label={`Đánh giá ${name}`}
    >
      <input type="hidden" name="offer_id" value={offerId} />
      <input type="hidden" name="to_id" value={toId} />
      <input type="hidden" name="stars" value={stars} />
      <h2 className="text-xl font-bold">{about === "mua" ? "Bán cho" : "Mua của"} {name} thấy sao?</h2>
      <div className="flex gap-1" role="group" aria-label="Số sao">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" onClick={() => setStars(n)} aria-pressed={stars === n} aria-label={`${n} sao`} className={`h-13 flex-1 rounded-xl text-2xl ${n <= stars ? "bg-amber-300" : "bg-white"}`}><Ico e="⭐" /></button>
        ))}
      </div>
      {stars > 0 && (
        <>
          <div className="grid grid-cols-2 gap-2">
            {rateTags(about).map((t) => (
              <label key={t.value} className="flex min-h-12 cursor-pointer items-center justify-center rounded-2xl border border-stone-300 bg-white px-2 text-center leading-tight font-semibold has-[:checked]:border-brand has-[:checked]:bg-brand has-[:checked]:text-white">
                <input type="checkbox" name="tags" value={t.value} defaultChecked={mine?.tags.includes(t.value)} className="sr-only" />
                {t.label}
              </label>
            ))}
          </div>
          <input name="comment" className="input" maxLength={200} defaultValue={mine?.comment ?? ""} placeholder="Viết thêm một câu (không bắt buộc)" aria-label="Viết thêm" />
          <button className="btn-primary" disabled={pending}>{pending ? "Đang gửi..." : mine ? "Sửa đánh giá" : "Gửi đánh giá"}</button>
        </>
      )}
      {state && <p role="status" className={state.ok ? "font-semibold text-brand-dark" : "font-semibold text-red-700"}>{state.msg}</p>}
      <p className="text-stone-600">Người khác thấy tên bạn và điều bạn ghi.</p>
    </form>
  );
}
