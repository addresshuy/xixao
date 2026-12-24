import { Ico } from "@/components/ico";
import { AppNav } from "@/components/app-nav";
import Link from "next/link";
import { notFound } from "next/navigation";
import { findCrop } from "@/lib/crops";
import { ARTICLES, findArticle, TOPIC_LABEL, type WikiSection } from "@/lib/wiki";
import { aiEnabled } from "@/lib/ai";
import { produceImage } from "@/lib/crop-photos";
import { ArticleRow } from "../../article-row";

export function generateStaticParams() {
  return ARTICLES.map((a) => ({ slug: a.slug }));
}

const TONE: Record<NonNullable<WikiSection["tone"]> | "none", string> = {
  none: "bg-white border border-stone-200",
  green: "bg-green-50",
  amber: "bg-amber-50",
  red: "bg-red-50 text-red-950",
};

export default async function ArticlePage({ params }: PageProps<"/so-tay/bai/[slug]">) {
  const { slug } = await params;
  const a = findArticle(slug);
  if (!a) notFound();
  const crop = a.crop ? findCrop(a.crop) : undefined;
  const related = (a.related ?? []).map(findArticle).filter((r) => r !== undefined);
  const back = crop ? { href: `/so-tay/${crop.value}`, label: `${crop.label}` } : { href: "/so-tay", label: "Sổ tay" };

  // Bài trồng, bón phân: ảnh cây đang lớn; bài thu hoạch: cây có nông sản.
  const hero = a.crop ? produceImage(a.crop, a.topic === "thu" ? 3 : 2) : null;

  return (
    <div className="flex flex-col gap-4 pt-4">
      <div>
        <Link href={back.href} className="back"><Ico e="←" /> {back.label}</Link>
        <h1 className="mt-2 text-3xl font-bold text-green-800"><Ico e={a.icon} /> {a.title}</h1>
        <p className="text-stone-600">
          {crop ? `${crop.icon} ${crop.label}, ` : ""}{TOPIC_LABEL[a.topic].label}
        </p>
        <p className="mt-2 text-lg">{a.summary}</p>
      </div>
      {hero && (
        <div className="flex justify-center rounded-3xl bg-gradient-to-b from-amber-50 to-mint py-3" data-testid="article-hero">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={hero} alt={crop ? `Cây ${crop.label.toLowerCase()}` : ""} className="h-44 w-auto object-contain" />
        </div>
      )}
      {a.sections.map((s) => (
        <section key={s.title} className={`rounded-2xl p-4 ${TONE[s.tone ?? "none"]}`}>
          <h2 className="text-xl font-bold"><Ico e={s.icon} /> {s.title}</h2>
          <ul className="mt-2 flex list-disc flex-col gap-1.5 pl-6 text-lg">
            {s.items.map((i) => <li key={i}>{i}</li>)}
          </ul>
        </section>
      ))}
      {crop && (
        <Link href={`/so-tay/${crop.value}#sau-benh`} className="flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-lime-50 px-3 text-lg font-bold text-green-900">
          <Ico e="🐛" /> Sâu bệnh {crop.label.toLowerCase()}
        </Link>
      )}
      {related.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="text-xl font-bold">Đọc thêm</h2>
          {related.map((r) => <ArticleRow key={r.slug} a={r} />)}
        </section>
      )}
      {aiEnabled() && (
        <Link href={crop ? `/hoi-ai?cay=${crop.value}` : "/hoi-ai"} className="btn-primary text-center"><Ico e="📷" /> Còn thắc mắc? Hỏi AI</Link>
      )}
      <p className="text-sm text-stone-600">Số liệu tham khảo, tính trên 1 công (1.000 m²), tuỳ giống, đất và vùng. Hỏi thêm cán bộ khuyến nông xã.</p>
      <AppNav />
    </div>
  );
}
