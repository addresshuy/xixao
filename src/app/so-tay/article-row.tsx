import { CropThumb } from "@/components/crop-thumb";
import Link from "next/link";
import type { Article } from "@/lib/wiki";

export function ArticleRow({ a }: { a: Article }) {
  return (
    <Link href={`/so-tay/bai/${a.slug}`} className="flex min-h-16 items-center gap-3 rounded-2xl bg-white px-4 py-3 border border-stone-200">
      <CropThumb k={a.crop} icon={a.icon} size="h-12 w-12" />
      <span className="min-w-0 flex-1">
        <b className="block text-lg leading-tight">{a.title}</b>
        <span className="line-clamp-2 text-stone-600">{a.summary}</span>
      </span>
      <span className="text-2xl text-stone-400" aria-hidden>›</span>
    </Link>
  );
}
