"use client";

import { Check } from "lucide-react";
import { startTransition } from "react";
import { saveSeed, type SeedState } from "@/app/ruong-cua-toi/seed-actions";
import type { Seed } from "@/lib/seed";
import { useFormAction } from "@/lib/use-form-action";
import { usePhotos } from "./photo-picker";
import { SeedFields } from "./seed-fields";

/** Ghi giống cho thửa (plotId) hoặc tin bán (listingId). */
export function SeedForm({ plotId = null, listingId = null, seed }: { plotId?: string | null; listingId?: string | null; seed: Seed }) {
  const photos = usePhotos(3);
  const [state, action, pending] = useFormAction<SeedState>(async (prev, fd) => {
    const r = await saveSeed(prev, fd);
    if (r?.ok) photos.clear();
    return r;
  }, null);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        fd.delete("photo_pick");
        photos.photos.forEach((x, i) => fd.append("seed_photos", x.blob, `giong-${i + 1}.jpg`));
        startTransition(() => action(fd));
      }}
      className="flex flex-col gap-4"
      aria-label="Giống lấy ở đâu"
      data-testid="seed-form"
    >
      <input type="hidden" name="plot" value={plotId ?? ""} />
      <input type="hidden" name="listing" value={listingId ?? ""} />
      <SeedFields key={seed.seed_photos.join()} seed={seed} photos={photos} />
      <p className="text-stone-600">Người mua coi được phần này trên tin bán. Ghi đúng thì họ yên tâm, dễ trả giá tốt hơn.</p>
      {state?.error && <p className="font-semibold text-red-700" role="alert">{state.error}</p>}
      {state?.ok && <p className="rounded-2xl bg-mint p-3 font-semibold text-brand-dark" role="status">Đã lưu.</p>}
      <button className="btn-primary" disabled={pending}><Check aria-hidden className="h-6 w-6" /> {pending ? "Đang lưu..." : "Lưu phần giống"}</button>
    </form>
  );
}
