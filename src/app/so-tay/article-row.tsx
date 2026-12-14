import Link from "next/link";
import type { Article } from "@/lib/wiki";

export function ArticleRow({ a }: { a: Article }) {
  return (
    <Link href={`/so-tay/bai/${a.slug}`} className="flex min-h-16 items-center gap-3 rounded-2xl bg-white px-4 py-3 shadow-sm">
      <span className="text-3xl" aria-hidden>{a.icon}</span>
      <span className="min-w-0 flex-1">
        <b className="block text-lg leading-tight">{a.title}</b>
        <span className="line-clamp-2 text-stone-600">{a.summary}</span>
      </span>
      <span className="text-2xl text-stone-400" aria-hidden>›</span>
    </Link>
  );
}
