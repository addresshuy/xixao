import Link from "next/link";
import type { Pest } from "@/lib/pests";
import { PestThumb } from "@/components/pest-thumb";

export function PestRow({ p, note }: { p: Pest; note?: string }) {
  return (
    <Link href={`/so-tay/${p.crop}/${p.key}`} className="flex min-h-16 items-center gap-3 rounded-2xl bg-white px-4 py-3 border border-stone-200">
      <PestThumb k={p.key} icon={p.icon} />
      <span className="min-w-0 flex-1">
        <b className="block text-lg leading-tight">{p.name}</b>
        <span className="line-clamp-2 text-stone-600">{note ?? p.when}</span>
      </span>
      <span className="text-2xl text-stone-400" aria-hidden>›</span>
    </Link>
  );
}
