import { Ico } from "@/components/ico";
import { CropThumb } from "@/components/crop-thumb";
import { AppNav } from "@/components/app-nav";
import { Suspense } from "react";
import Link from "next/link";
import { PestThumb } from "@/components/pest-thumb";
import { CROPS, findCrop } from "@/lib/crops";
import { pestsOf, searchPests } from "@/lib/pests";
import { aiEnabled } from "@/lib/ai";
import { articlesOf, generalArticles, searchArticles } from "@/lib/wiki";
import { ArticleRow } from "./article-row";
import { TipList } from "@/components/tip-list";
import { createClient } from "@/lib/supabase/server";

/** Kết quả tìm: đọc searchParams nên nằm trong Suspense. */
async function Search({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  const query = (q ?? "").slice(0, 60);
  const found = searchPests(query);
  const articles = searchArticles(query);
  let tips: { id: string; title: string }[] = [];
  if (query.trim().length >= 2) {
    const supabase = await createClient();
    const like = `%${query.trim().replace(/[%_,()]/g, " ")}%`;
    const { data } = await supabase.from("community_tips").select("id, title").eq("status", "ok").or(`title.ilike.${like},question.ilike.${like}`).limit(5);
    tips = data ?? [];
  }
  return (
    <>
      <form className="flex gap-2" role="search">
        <input name="q" defaultValue={query} placeholder="Tìm: rầy, bón phân, phèn..." className="input min-w-0 flex-1" aria-label="Tìm trong sổ tay" />
        <button className="shrink-0 rounded-xl bg-green-700 px-4 text-lg font-semibold text-white">Tìm</button>
      </form>
      {query && (
        <section className="flex flex-col gap-2" aria-live="polite">
          {found.length + articles.length + tips.length === 0 && <p className="rounded-2xl bg-white p-4 text-stone-600">Không thấy “{query}”. {aiEnabled() ? "Thử chụp ảnh hỏi AI ở trên, hoặc hỏi bà con trong xóm." : "Thử hỏi bà con trong xóm ở dưới."}</p>}
          {tips.map((t) => (
            <Link key={t.id} href={`/so-tay/kinh-nghiem/${t.id}`} className="flex min-h-14 items-center gap-3 rounded-2xl bg-white px-4 py-3 border border-stone-200">
              <span className="text-3xl" aria-hidden><Ico e="🌟" /></span>
              <span className="min-w-0 flex-1">
                <b className="block text-lg leading-tight">{t.title}</b>
                <span className="text-stone-600">Kinh nghiệm bà con</span>
              </span>
            </Link>
          ))}
          {articles.map((a) => <ArticleRow key={a.slug} a={a} />)}
          {found.map((p) => (
            <Link key={`${p.crop}-${p.key}`} href={`/so-tay/${p.crop}/${p.key}`} className="flex min-h-14 items-center gap-3 rounded-2xl bg-white px-4 py-3 border border-stone-200">
              <PestThumb k={p.key} icon={p.icon} />
              <span className="min-w-0 flex-1">
                <b className="block text-lg leading-tight">{p.name}</b>
                <span className="text-stone-600">{findCrop(p.crop)?.icon} {findCrop(p.crop)?.label}</span>
              </span>
            </Link>
          ))}
        </section>
      )}
    </>
  );
}

export default function HandbookPage({ searchParams }: PageProps<"/so-tay">) {
  return (
    <div className="flex flex-col gap-5 pt-4">
      <div>
        <Link href="/trang-chu" className="back"><Ico e="←" /> Tin xóm</Link>
        <h1 className="mt-2 text-3xl font-bold text-green-800"><Ico e="📖" /> Sổ tay nhà nông</h1>
        <p className="text-stone-600">Cách trồng, bón phân, thu hoạch và trị sâu bệnh.</p>
      </div>
      {aiEnabled() && (
        <Link href="/hoi-ai" className="flex items-center gap-4 rounded-3xl bg-green-700 p-5 text-white shadow-sm active:bg-green-800">
          <span className="text-5xl" aria-hidden><Ico e="📷" /></span>
          <span>
            <b className="block text-2xl leading-tight">Chụp ảnh hỏi AI</b>
            <span className="text-green-50">Cây bị gì? Chụp lá, trái rồi hỏi</span>
          </span>
        </Link>
      )}
      <Link href="/bang-tin/dang?loai=hoi" className="flex items-center gap-4 rounded-3xl bg-mint p-4 text-brand shadow-sm">
        <span className="text-4xl" aria-hidden><Ico e="🙋" /></span>
        <span>
          <b className="block text-xl leading-tight">Hỏi bà con trong xóm</b>
          <span className="text-stone-700">Người đã gặp rồi sẽ chỉ cách</span>
        </span>
      </Link>
      <Link href="/thuoc" className="flex items-center gap-4 rounded-3xl bg-white p-4 border border-stone-200" data-testid="thuoc-entry">
        <span className="text-4xl" aria-hidden><Ico e="💊" /></span>
        <span>
          <b className="block text-xl leading-tight">Thuốc & phân, giá thuốc</b>
          <span className="text-stone-700">Thuốc cho từng sâu bệnh, lịch bón phân, giá quanh đây</span>
        </span>
      </Link>
      <Suspense>
        <Search searchParams={searchParams as Promise<{ q?: string }>} />
      </Suspense>
      <h2 className="text-xl font-bold">Chọn loại cây</h2>
      <div className="grid grid-cols-2 gap-3">
        {CROPS.map((c) => (
          <Link key={c.value} href={`/so-tay/${c.value}`} className="flex flex-col items-center gap-1 rounded-2xl bg-white p-4 text-center border border-stone-200 active:scale-95">
            <CropThumb k={c.value} icon={c.icon} size="h-20 w-20" text="text-4xl" />
            <b className="text-lg leading-tight">{c.label}</b>
            <span className="text-stone-600">{articlesOf(c.value).length} bài, {pestsOf(c.value).length} sâu bệnh</span>
          </Link>
        ))}
      </div>
      <Suspense>
        <TipList />
      </Suspense>
      <h2 className="text-xl font-bold">Kiến thức chung</h2>
      <div className="flex flex-col gap-2">
        {generalArticles().map((a) => <ArticleRow key={a.slug} a={a} />)}
      </div>
      <AppNav />
    </div>
  );
}
