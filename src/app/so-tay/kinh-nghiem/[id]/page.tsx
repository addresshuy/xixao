import { Ico } from "@/components/ico";
import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AppNav } from "@/components/app-nav";
import { ExpertBadge } from "@/components/expert-badge";
import { Loading } from "@/components/loading";
import { ReportButton } from "@/components/report-button";
import { ShareButton } from "@/components/share-button";
import { cropLabelOf, postPhotoUrl, TIP_COLUMNS, timeAgo, type Tip } from "@/lib/feed";
import { findPest, SAFETY } from "@/lib/pests";
import { getCurrentProfile } from "@/lib/supabase/server";
import { markHelped } from "@/app/bang-tin/actions";

type Row = Tip & { author: { id: string; full_name: string | null; expert: boolean; expert_note: string | null; solved_count: number; commune: string | null } | null };

/** Một bài "Kinh nghiệm bà con": câu hỏi + cách đã giải quyết được, ghi tên người trả lời. */
async function TipContent({ params }: { params: Promise<{ id: string }> }) {
  const { supabase, userId } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { data } = await supabase
    .from("community_tips")
    .select(`${TIP_COLUMNS}, author:profiles!community_tips_answer_by_fkey(id, full_name, expert, expert_note, solved_count, commune)`)
    .eq("id", id)
    .maybeSingle();
  const t = data as unknown as Row | null;
  if (!t) notFound();
  const { data: helped } = await supabase.from("tip_helps").select("tip_id").eq("tip_id", id).eq("user_id", userId).maybeSingle();
  const pest = t.crop && t.pest_key ? findPest(t.crop, t.pest_key) : null;
  const crop = cropLabelOf(t);
  const isAuthor = t.answer_by === userId;

  return (
    <div className="flex flex-col gap-4">
      <div>
        <p className="font-semibold text-amber-800"><Ico e="🌟" /> Kinh nghiệm bà con</p>
        <h1 className="text-3xl leading-tight font-bold text-green-800">{t.title}</h1>
        <div className="mt-2 flex flex-wrap gap-2">
          {crop && <span className="tag">{crop}</span>}
          {pest && <Link href={`/so-tay/${pest.crop}/${pest.key}`} className="tag underline"><Ico e={pest.icon} /> {pest.name}</Link>}
          <span className="tag"><Ico e="🕒" /> {timeAgo(t.created_at)}</span>
        </div>
      </div>

      <section className="rounded-2xl bg-white p-4 border border-stone-200">
        <h2 className="text-xl font-bold"><Ico e="🙋" /> Bà con hỏi</h2>
        <p className="mt-1 text-lg whitespace-pre-line">{t.question}</p>
        {t.photos.length > 0 && (
          <div className="mt-2 grid grid-cols-2 gap-1.5">
            {t.photos.map((ph, i) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={ph} src={postPhotoUrl(ph)} alt={`Ảnh câu hỏi ${i + 1}`} loading="lazy" className="aspect-square w-full rounded-2xl object-cover" />
            ))}
          </div>
        )}
      </section>

      <section className="rounded-2xl border-2 border-green-600 bg-green-50 p-4">
        <h2 className="text-xl font-bold text-green-900"><Ico e="✅" /> Cách đã giải quyết được</h2>
        <p className="mt-1 text-lg whitespace-pre-line">{t.answer}</p>
        {t.answer_photo && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={postPhotoUrl(t.answer_photo)} alt="Ảnh kèm câu trả lời" loading="lazy" className="mt-2 max-h-72 rounded-2xl object-cover" />
        )}
        <div className="mt-3 flex flex-col gap-1 border-t border-green-200 pt-3">
          <p className="flex flex-wrap items-center gap-2 text-lg font-bold">
            {t.author?.full_name ?? "Bà con"} {t.author?.expert && <ExpertBadge />}
          </p>
          <p className="text-stone-700">
            {[t.author?.commune, t.author?.solved_count ? `đã giúp ${t.author.solved_count} câu hỏi` : null, t.author?.expert_note].filter(Boolean).join(", ")}
          </p>
        </div>
      </section>

      <div className="flex flex-col gap-2">
        {isAuthor ? (
          <p className="rounded-2xl bg-mint p-3 font-semibold text-brand"><Ico e="🙌" /> {t.helped_count} người đã nói cách của bạn giúp được họ.</p>
        ) : helped ? (
          <p className="rounded-2xl bg-mint p-3 font-semibold text-brand"><Ico e="🙌" /> Bạn đã cảm ơn. {t.helped_count} người thấy cách này hữu ích.</p>
        ) : (
          <form action={markHelped}>
            <input type="hidden" name="tip_id" value={t.id} />
            <button className="flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-brand px-3 text-lg font-bold text-white">
              <Ico e="🙌" /> Cách này giúp được tôi{t.helped_count ? ` (${t.helped_count})` : ""}
            </button>
          </form>
        )}
        <ShareButton title={t.title} text={`🌟 ${t.title}: cách bà con đã làm được`} path={`/so-tay/kinh-nghiem/${t.id}`} />
        {t.post_id && <Link href={`/bang-tin/${t.post_id}`} className="py-2 text-center font-semibold text-brand underline">Xem bài gốc và các trả lời khác</Link>}
      </div>

      <section className="rounded-2xl bg-red-50 p-4 text-red-950">
        <p className="font-bold"><Ico e="⚠" /> Đây là kinh nghiệm thực tế của bà con, không phải khuyến cáo chính thức.</p>
        <ul className="mt-2 flex list-disc flex-col gap-1 pl-6">
          {SAFETY.map((s) => <li key={s}>{s}</li>)}
        </ul>
      </section>
      {!isAuthor && <ReportButton tipId={t.id} what="bài này (chỉ sai, nguy hiểm)" />}
    </div>
  );
}

export default function TipPage({ params }: PageProps<"/so-tay/kinh-nghiem/[id]">) {
  return (
    <div className="flex flex-col gap-4 pt-4">
      <Link href="/so-tay" className="back"><Ico e="←" /> Sổ tay nhà nông</Link>
      <Suspense fallback={<Loading />}>
        <TipContent params={params} />
      </Suspense>
      <AppNav />
    </div>
  );
}
