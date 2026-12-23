import type { PestPhoto } from "@/lib/pest-photos";

/** Ảnh thật của sâu bệnh trên trang chi tiết, kèm chú thích và nguồn ảnh (giấy phép tự do). */
export function PestGallery({ photos, name }: { photos: PestPhoto[]; name: string }) {
  if (!photos.length) return null;
  return (
    <section aria-label={`Ảnh ${name}`} className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-1" data-testid="pest-photos">
      {photos.map((ph) => (
        <figure key={ph.src} className={`${photos.length > 1 ? "w-[85%]" : "w-full"} shrink-0 snap-center overflow-hidden rounded-2xl bg-white border border-stone-200`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={ph.src} alt={`${name}: ${ph.caption}`} loading="lazy" className="aspect-[4/3] w-full object-cover" />
          <figcaption className="px-3 py-2">
            <span className="block text-lg leading-snug">{ph.caption}</span>
            <a href={ph.page} target="_blank" rel="noreferrer" className="block text-xs text-stone-500 underline">
              Ảnh: {ph.author} · {ph.license} · {ph.source}
            </a>
          </figcaption>
        </figure>
      ))}
    </section>
  );
}
