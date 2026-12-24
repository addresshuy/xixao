import { Ico } from "@/components/ico";
import { pestPhotos } from "@/lib/pest-photos";

/** Ảnh thật nhỏ của sâu bệnh cho các dòng danh sách; chưa có ảnh thì hiện biểu tượng. */
export function PestThumb({ k, icon }: { k: string; icon: string }) {
  const ph = pestPhotos(k)[0];
  if (!ph) {
    return (
      <span className="text-3xl" aria-hidden>
        <Ico e={icon} />
      </span>
    );
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={ph.src} alt="" aria-hidden loading="lazy" className="h-14 w-14 shrink-0 rounded-xl object-cover" />;
}
