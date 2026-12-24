import { Ico } from "@/components/ico";
import { supplyKind, supplyPhoto, type Supply } from "@/lib/supplies";

/** Hình món hàng; chưa có hình thì hiện biểu tượng loại hàng. */
export function SupplyThumb({ p, size = "h-20 w-20", icon = "text-4xl" }: { p: Pick<Supply, "photo" | "kind" | "name">; size?: string; icon?: string }) {
  return p.photo ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={supplyPhoto(p.photo)} alt={p.name} loading="lazy" className={`${size} shrink-0 rounded-2xl border border-stone-200 bg-white object-contain`} />
  ) : (
    <span className={`flex ${size} ${icon} shrink-0 items-center justify-center rounded-2xl bg-mint text-brand`} aria-hidden>
      <Ico e={supplyKind(p.kind)?.icon ?? "📦"} />
    </span>
  );
}
