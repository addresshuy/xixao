import { Ico } from "@/components/ico";

/** Màu và lời của từng loại tin trên bảng tin: nhìn dải màu trên đầu thẻ là biết tin gì. */
const KINDS = {
  viec: { icon: "👷", label: "Cần người làm", band: "bg-sky-100 text-sky-950", dot: "bg-sky-700" },
  ban: { icon: "🧺", label: "Bán nông sản", band: "bg-green-100 text-green-950", dot: "bg-green-700" },
  mua: { icon: "🛻", label: "Cần mua", band: "bg-orange-100 text-orange-950", dot: "bg-orange-700" },
  hoi: { icon: "🙋", label: "Hỏi bà con", band: "bg-rose-100 text-rose-950", dot: "bg-rose-700" },
  kinh_nghiem: { icon: "💡", label: "Kinh nghiệm", band: "bg-violet-100 text-violet-950", dot: "bg-violet-700" },
  khoe_mua: { icon: "🌾", label: "Khoe mùa", band: "bg-yellow-100 text-yellow-950", dot: "bg-yellow-700" },
  rao_vat: { icon: "📢", label: "Rao vặt", band: "bg-stone-100 text-stone-900", dot: "bg-stone-600" },
} as const;
export type BandKind = keyof typeof KINDS;

/** Dải màu trên đầu thẻ tin (đặt đầu tiên trong .card). `right`: giờ đăng. */
export function KindBand({ kind, right }: { kind: BandKind; right?: React.ReactNode }) {
  const k = KINDS[kind];
  return (
    <div className={`-mx-4 -mt-4 flex items-center gap-2.5 rounded-t-3xl px-4 py-2 ${k.band}`} data-testid="kind-band">
      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white ${k.dot}`} aria-hidden><Ico e={k.icon} /></span>
      <b className="min-w-0 flex-1 text-lg leading-tight">{k.label}</b>
      {right && <span className="shrink-0 text-sm">{right}</span>}
    </div>
  );
}
