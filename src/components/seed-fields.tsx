"use client";

import { useState } from "react";
import { photoUrl } from "@/lib/market";
import { SEED_TIMES, type Seed } from "@/lib/seed";
import { PhotoPicker, type usePhotos } from "./photo-picker";

/** Các ô về giống: lấy ở đâu, vụ thứ mấy, bao nhiêu ký, hình giống. Form tự gắn ảnh mới vào FormData ("seed_photos"). */
export function SeedFields({ seed, photos }: { seed: Seed; photos: ReturnType<typeof usePhotos> }) {
  const [kept, setKept] = useState(seed.seed_photos);
  return (
    <div className="flex flex-col gap-4">
      <label>
        <span className="label">Giống lấy ở đâu?</span>
        <input name="seed_from" className="input" defaultValue={seed.seed_from ?? ""} placeholder="Ví dụ: Trại giống ở huyện Bình Tân" maxLength={120} />
      </label>
      <fieldset>
        <legend className="label">Giống này trồng vụ thứ mấy?</legend>
        <div className="grid grid-cols-2 gap-2">
          {SEED_TIMES.map((t) => (
            <label key={t.value} className="flex min-h-15 cursor-pointer flex-col items-center justify-center rounded-2xl border border-stone-300 bg-white p-2 text-center leading-tight has-[:checked]:border-brand has-[:checked]:bg-brand has-[:checked]:text-white">
              <input type="radio" name="seed_times" value={t.value} defaultChecked={seed.seed_times === t.value} className="sr-only" />
              <b>{t.label}</b>
              <span className="text-sm">{t.sub}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <label>
        <span className="label">Trồng bao nhiêu ký giống?</span>
        <span className="flex items-center gap-3"><input name="seed_kg" inputMode="decimal" className="input w-36! text-xl font-bold" defaultValue={seed.seed_kg != null ? String(seed.seed_kg).replace(".", ",") : ""} placeholder="300" /> ký</span>
      </label>
      <div>
        <span className="label">Hình giống lúc trồng (tối đa 3)</span>
        {kept.length > 0 && (
          <div className="mb-2 grid grid-cols-3 gap-2">
            {kept.map((p, i) => (
              <div key={p} className="relative">
                <input type="hidden" name="seed_kept" value={p} />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={photoUrl(p)} alt={`Hình giống ${i + 1}`} className="aspect-square w-full rounded-2xl object-cover" />
                <button type="button" onClick={() => setKept((c) => c.filter((x) => x !== p))} className="absolute top-1 right-1 h-9 w-9 rounded-full bg-white/90 text-lg font-bold" aria-label={`Bỏ hình giống ${i + 1}`}>✕</button>
              </div>
            ))}
          </div>
        )}
        {kept.length < 3 && <PhotoPicker state={photos} label="Thêm hình" />}
      </div>
    </div>
  );
}
