import { Ico } from "@/components/ico";
/** Huy hiệu "🌟 Nông dân giỏi" cạnh tên. `note`: thành quả, hiện khi có chỗ. */
export function ExpertBadge({ note, big = false }: { note?: string | null; big?: boolean }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full bg-amber-100 font-bold text-amber-900 ${big ? "px-3 py-1 text-base" : "px-2 py-0.5 text-sm"}`}
      title={note ?? "Nông dân giỏi: có kinh nghiệm, có thành quả, đã giúp được bà con"}
    >
      <span aria-hidden><Ico e="🌟" /></span> Nông dân giỏi{big && note ? `, ${note}` : ""}
    </span>
  );
}
