import { Ico } from "@/components/ico";
import { Suspense } from "react";
import { AppNav } from "@/components/app-nav";
import { TipList } from "@/components/tip-list";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CROPS, findCrop } from "@/lib/crops";
import { KIND_LABEL, pestsOf } from "@/lib/pests";
import { PestRow } from "../pest-row";
import { ArticleRow } from "../article-row";
import { articlesOf } from "@/lib/wiki";
import { CropThumb } from "@/components/crop-thumb";

export function generateStaticParams() {
  return CROPS.map((c) => ({ cay: c.value }));
}

export default async function CropPestsPage({ params }: PageProps<"/so-tay/[cay]">) {
  const { cay } = await params;
  const crop = findCrop(cay);
  if (!crop) notFound();
  const pests = pestsOf(cay);
  const articles = articlesOf(cay);
  const kinds = (["sau", "benh", "khac"] as const).filter((k) => pests.some((p) => p.kind === k));

  return (
    <div className="flex flex-col gap-5 pt-4">
      <div>
        <Link href="/so-tay" className="back"><Ico e="←" /> Sổ tay</Link>
        <h1 className="mt-2 flex items-center gap-2 text-3xl font-bold text-green-800">
          <CropThumb k={crop.value} icon={crop.icon} size="h-14 w-14" />
          {crop.label}
        </h1>
        <p className="text-stone-600">Cách trồng, bón phân, thu hoạch và sâu bệnh hay gặp.</p>
      </div>
      {articles.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="text-xl font-bold"><Ico e="📖" /> Cách làm</h2>
          {articles.map((a) => <ArticleRow key={a.slug} a={a} />)}
        </section>
      )}
      <Suspense>
        <TipList crop={cay} />
      </Suspense>
      <h2 id="sau-benh" className="scroll-mt-4 text-2xl font-bold text-green-800"><Ico e="🐛" /> Sâu bệnh</h2>
      {kinds.map((k) => (
        <section key={k} className="flex flex-col gap-2">
          <h2 className="text-xl font-bold">{KIND_LABEL[k]}</h2>
          {pests.filter((p) => p.kind === k).sort((a, b) => a.fromDay - b.fromDay).map((p) => <PestRow key={p.key} p={p} />)}
        </section>
      ))}
      <AppNav />
    </div>
  );
}
