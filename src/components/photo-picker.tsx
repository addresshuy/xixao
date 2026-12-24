"use client";

import { Ico } from "@/components/ico";
import { useEffect, useState } from "react";
import { shrinkImage } from "@/lib/shrink-image";

export type PickedPhoto = { blob: Blob; url: string };

/** Chọn / chụp ảnh, thu nhỏ trên máy rồi giữ trong state. Form tự gắn blob vào FormData khi gửi. */
export function usePhotos(max: number) {
  const [photos, setPhotos] = useState<PickedPhoto[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => () => photos.forEach((x) => URL.revokeObjectURL(x.url)), [photos]);
  async function pick(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []).slice(0, max - photos.length);
    e.target.value = "";
    const out: PickedPhoto[] = [];
    for (const f of files) {
      try {
        const blob = await shrinkImage(f, 1280, 0.8);
        out.push({ blob, url: URL.createObjectURL(blob) });
      } catch {
        setMsg("Có ảnh chưa đọc được, bạn chụp lại thử nhé.");
      }
    }
    setPhotos((cur) => [...cur, ...out].slice(0, max));
  }
  const remove = (p: PickedPhoto) => setPhotos((cur) => cur.filter((x) => x !== p));
  const clear = () => setPhotos([]);
  return { photos, msg, pick, remove, clear, max };
}

export function PhotoPicker({ state, label = "Thêm ảnh", small = false }: { state: ReturnType<typeof usePhotos>; label?: string; small?: boolean }) {
  const { photos, msg, pick, remove, max } = state;
  return (
    <div>
      <div className={`grid gap-2 ${small ? "grid-cols-4" : "grid-cols-3"}`}>
        {photos.map((x, i) => (
          <div key={x.url} className="relative">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={x.url} alt={`Ảnh ${i + 1}`} className="aspect-square w-full rounded-2xl object-cover" />
            <button type="button" onClick={() => remove(x)} className="absolute top-1 right-1 h-9 w-9 rounded-full bg-white/90 text-lg font-bold" aria-label={`Bỏ ảnh ${i + 1}`}>
              ✕
            </button>
          </div>
        ))}
        {photos.length < max && (
          <label className="flex aspect-square cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-stone-400 bg-white text-center">
            <span className={small ? "text-2xl" : "text-4xl"} aria-hidden><Ico e="📷" /></span>
            <span className="text-sm font-semibold">{label}</span>
            <input name="photo_pick" type="file" accept="image/*" multiple={max > 1} className="sr-only" onChange={pick} />
          </label>
        )}
      </div>
      {msg && <p className="font-semibold text-red-700">{msg}</p>}
    </div>
  );
}
