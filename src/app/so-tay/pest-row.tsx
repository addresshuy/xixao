import Link from "next/link";
import type { Pest } from "@/lib/pests";

export function PestRow({ p, note }: { p: Pest; note?: string }) {
  return (
    <Link href={`/so-tay/${p.crop}/${p.key}`} className="flex min-h-16 items-center gap-3 rounded-2xl bg-white px-4 py-3 shadow-sm">
      <span className="text-3xl" aria-hidden>{p.icon}</span>
      <span className="min-w-0 flex-1">
        <b className="block text-lg leading-tight">{p.name}</b>
        <span className="line-clamp-2 text-stone-600">{note ?? p.when}</span>
      </span>
      <span className="text-2xl text-stone-400" aria-hidden>›</span>
    </Link>
  );
}
