import { Ico } from "@/components/ico";
import { produceImage } from "@/lib/crop-photos";

/**
 * Ảnh nông sản cho ô chọn cây, dòng giá, bài sổ tay; chưa có ảnh thì hiện biểu tượng.
 * `k` là khoá cây, khoá giá hoặc tên cây. `size` là cạnh ô (lớp Tailwind h-/w-).
 */
export function CropThumb({ k, icon, size = "h-12 w-12", text = "text-3xl", className = "" }: { k: string | null | undefined; icon: string; size?: string; text?: string; className?: string }) {
  const src = produceImage(k);
  if (!src) {
    return (
      <span className={`${text} leading-none ${className}`} aria-hidden>
        <Ico e={icon} />
      </span>
    );
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt="" aria-hidden loading="lazy" className={`${size} shrink-0 object-contain ${className}`} />;
}
