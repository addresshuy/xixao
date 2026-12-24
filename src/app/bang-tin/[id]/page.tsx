import { Ico } from "@/components/ico";
import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AppNav } from "@/components/app-nav";
import { AuthorRow } from "@/components/author-row";
import { ExpertBadge } from "@/components/expert-badge";
import { KindBand } from "@/components/kind-band";
import { Loading } from "@/components/loading";
import { ReportButton } from "@/components/report-button";
import { ShareButton } from "@/components/share-button";
import {
  AUTHOR_COLUMNS,
  COMMENT_COLUMNS,
  cropLabelOf,
  POST_COLUMNS,
  postKind,
  postPhotoUrl,
  similar,
  similarPosts,
  suggestionHref,
  suggestionTitle,
  timeAgo,
  type Author,
  type Comment,
  type Post,
} from "@/lib/feed";
import { findPest } from "@/lib/pests";
import { loadReactions } from "@/lib/reactions";
import { getCurrentProfile } from "@/lib/supabase/server";
import { deleteComment, deletePost, toggleLike } from "../actions";
import { loadTips } from "../data";
import { ReactionBar } from "../reaction-bar";
import { CommentForm, SolveButton } from "./parts";

type PostRow = Post & { author: Author | null };
type CommentRow = Comment & { author: Author | null };

function Name({ a }: { a: Author | null }) {
  return (
    <span className="flex flex-wrap items-center gap-x-2 gap-y-1 font-bold">
      {a?.full_name ?? "Bà con"}
      {a?.expert && <ExpertBadge />}
    </span>
  );
}

async function PostContent({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ moi?: string }> }) {
  const { supabase, userId } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  const { id } = await params;
  const { moi } = await searchParams;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();

  const { data } = await supabase
    .from("posts")
    .select(`${POST_COLUMNS}, author:profiles!posts_author_id_fkey(${AUTHOR_COLUMNS})`)
    .eq("id", id)
    .maybeSingle();
  const p = data as unknown as PostRow | null;
  if (!p) notFound();

  const [{ data: cdata }, { mine: likes, counts }, { data: tip }] = await Promise.all([
    supabase
      .from("post_comments")
      .select(`${COMMENT_COLUMNS}, author:profiles!post_comments_author_id_fkey(${AUTHOR_COLUMNS})`)
      .eq("post_id", id)
      .order("created_at", { ascending: true })
      .limit(300),
    loadReactions(supabase, userId, [id]),
    supabase.from("community_tips").select("id, title").eq("post_id", id).eq("status", "ok").maybeSingle(),
  ]);
  // Câu đã giải quyết lên đầu, rồi câu của Nông dân giỏi, rồi theo thời gian
  const comments = ((cdata ?? []) as unknown as CommentRow[])
    .filter((c) => c.status === "ok" || c.author_id === userId)
    .sort((a, b) => Number(b.is_solution) - Number(a.is_solution) || Number(!!b.author?.expert) - Number(!!a.author?.expert) || a.created_at.localeCompare(b.created_at));

  const mine = p.author_id === userId;
  const liked = likes.get(id) ?? null;
  const isQuestion = p.kind === "hoi";
  const k = postKind(p.kind);
  const crop = cropLabelOf(p);
  const pest = p.crop && p.pest_key ? findPest(p.crop, p.pest_key) : null;
  const related = isQuestion && p.status === "open" ? similar(p.body, p.crop, await loadTips(supabase, p.crop), p.pest_key, 3) : [];
  // Bài đăng cùng chủ đề trên bảng tin (cùng cây trước), câu đã giải quyết lên đầu
  let sameTopic: Post[] = [];
  if (p.kind === "hoi" || p.kind === "kinh_nghiem") {
    let q = supabase.from("posts").select(POST_COLUMNS).in("kind", ["hoi", "kinh_nghiem"]).neq("status", "hidden").order("created_at", { ascending: false }).limit(200);
    if (p.crop) q = q.eq("crop", p.crop);
    const { data: others } = await q;
    sameTopic = similarPosts(p, (others ?? []) as unknown as Post[], 5);
  }
  const defaultTitle = `${p.crop_label ? p.crop_label + ": " : ""}${p.body.replace(/\s+/g, " ").slice(0, 70)}`;
  const shareText = `${k.icon} ${isQuestion ? "Bà con giúp với: " : ""}${p.body.replace(/\s+/g, " ").slice(0, 120)}`;

  return (
    <div className="flex flex-col gap-4">
      {moi && (
        <div className="flex flex-col gap-2 rounded-2xl bg-green-50 p-4">
          <p className="text-lg font-semibold text-green-900"><Ico e="✅" /> Đã đăng lên bảng tin xóm.</p>
          <p className="text-green-900">Gửi cho người quen qua Zalo để được trả lời nhanh hơn.</p>
          <ShareButton title="Xì Xào" text={shareText} path={`/bang-tin/${p.id}`} />
        </div>
      )}

      <article className="card flex flex-col gap-3">
        <h1 className="sr-only">{k.label}: {defaultTitle}</h1>
        <KindBand kind={p.kind} right={timeAgo(p.created_at)} />
        <AuthorRow id={p.author_id} name={p.author?.full_name} avg={p.author?.rating_avg} count={p.author?.rating_count} expert={p.author?.expert} meta={p.author?.commune ?? p.commune} mine={mine} />
        {(crop || pest || p.status !== "open") && (
          <div className="flex flex-wrap gap-2">
            {crop && <span className="tag">{crop}</span>}
            {pest && <Link href={`/so-tay/${pest.crop}/${pest.key}`} className="tag underline"><Ico e={pest.icon} /> {pest.name}</Link>}
            {p.status === "solved" && <span className="tag bg-green-100! text-green-900!"><Ico e="✅" /> Đã giải quyết</span>}
            {p.status === "hidden" && <span className="tag bg-red-100! text-red-900!">Đã bị ẩn</span>}
          </div>
        )}
        <p className="text-lg whitespace-pre-line">{p.body}</p>
        {p.photos.map((ph, i) => (
          <a key={ph} href={postPhotoUrl(ph)} target="_blank" rel="noreferrer">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={postPhotoUrl(ph)} alt={`Ảnh ${i + 1}`} className="w-full rounded-2xl object-cover" />
          </a>
        ))}
        {p.kind === "khoe_mua" && <ReactionBar postId={p.id} mine={liked} counts={counts.get(id) ?? {}} />}
        <div className={`grid gap-2 ${p.kind === "khoe_mua" ? "" : "grid-cols-2"}`}>
          {p.kind !== "khoe_mua" && (
          <form action={toggleLike}>
            <input type="hidden" name="post_id" value={p.id} />
            <input type="hidden" name="on" value={liked ? "0" : "1"} />
            <button aria-pressed={!!liked} className={`flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl px-3 font-bold ${liked ? "bg-brand text-white" : "bg-mint text-brand"}`}>
              <Ico e="👍" /> Hay ({p.like_count})
            </button>
          </form>
          )}
          <ShareButton title="Xì Xào" text={shareText} path={`/bang-tin/${p.id}`} />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          {!mine && <ReportButton postId={p.id} what="bài này" />}
          {mine && (
            <form action={deletePost}>
              <input type="hidden" name="id" value={p.id} />
              <button className="min-h-11 text-stone-600 underline"><Ico e="🗑" /> Xoá bài</button>
            </form>
          )}
        </div>
      </article>

      {tip && (
        <Link href={`/so-tay/kinh-nghiem/${tip.id}`} className="flex items-center gap-3 rounded-2xl bg-amber-50 p-4">
          <span className="text-3xl" aria-hidden><Ico e="📖" /></span>
          <span>
            <b className="block text-lg leading-tight text-amber-950">Đã lưu vào Sổ tay nhà nông</b>
            <span className="text-amber-900">{tip.title}</span>
          </span>
        </Link>
      )}

      {related.length > 0 && (
        <section className="rounded-2xl bg-amber-50 p-4">
          <h2 className="text-lg font-bold text-amber-950"><Ico e="📖" /> Sổ tay có bài giống câu hỏi này</h2>
          <ul className="mt-2 flex flex-col gap-2">
            {related.map((s) => {
              const t = suggestionTitle(s);
              return (
                <li key={suggestionHref(s)}>
                  <Link href={suggestionHref(s)} className="flex min-h-12 items-center gap-3 rounded-xl bg-white px-3 py-2">
                    <span className="text-2xl" aria-hidden><Ico e={t.icon} /></span>
                    <span className="min-w-0">
                      <b className="block leading-tight">{t.title}</b>
                      <span className="text-sm text-stone-600">{t.sub}</span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {sameTopic.length > 0 && (
        <section className="rounded-2xl bg-sky-50 p-4" aria-label="Bài đăng cùng chủ đề">
          <h2 className="text-lg font-bold text-sky-950"><Ico e="🔗" /> Bài đăng cùng chủ đề với bạn</h2>
          <ul className="mt-2 flex flex-col gap-2">
            {sameTopic.map((o) => (
              <li key={o.id}>
                <Link href={`/bang-tin/${o.id}`} className="flex min-h-12 items-center gap-3 rounded-xl bg-white px-3 py-2">
                  <span className="text-2xl" aria-hidden>{o.status === "solved" ? <Ico e="✅" /> : postKind(o.kind).icon}</span>
                  <span className="min-w-0">
                    <b className="line-clamp-2 block leading-tight">{o.body}</b>
                    <span className="text-sm text-stone-600">
                      {[o.status === "solved" ? "Đã giải quyết" : null, `${o.comment_count} ${o.kind === "hoi" ? "trả lời" : "bình luận"}`, timeAgo(o.created_at)].filter(Boolean).join(", ")}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="flex flex-col gap-3" aria-label={isQuestion ? "Trả lời" : "Bình luận"}>
        <h2 className="text-xl font-bold"><Ico e="💬" /> {comments.length} {isQuestion ? "trả lời" : "bình luận"}</h2>
        {mine && isQuestion && p.status === "open" && comments.some((c) => c.author_id !== userId) && (
          <p className="rounded-xl bg-stone-50 p-3 text-stone-700">Làm theo thấy hết bệnh thì bấm <b>“Cách này đã giải quyết được”</b> dưới câu trả lời đó. Cách làm sẽ được lưu vào sổ tay cho bà con sau này.</p>
        )}
        {comments.map((c) => (
          <div key={c.id} className={`flex flex-col gap-2 rounded-2xl p-4 ${c.is_solution ? "border-2 border-green-600 bg-green-50" : "bg-white"}`}>
            {c.is_solution && <p className="font-bold text-green-800"><Ico e="✅" /> Cách đã giải quyết được</p>}
            <div className="flex items-baseline justify-between gap-2">
              <Name a={c.author} />
              <span className="shrink-0 text-sm text-stone-500">{timeAgo(c.created_at)}</span>
            </div>
            {c.author?.expert && c.author.expert_note && <p className="text-sm text-amber-900"><Ico e="🏆" /> {c.author.expert_note}</p>}
            <p className="text-lg whitespace-pre-line">{c.body}</p>
            {c.photo && (
              <a href={postPhotoUrl(c.photo)} target="_blank" rel="noreferrer">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={postPhotoUrl(c.photo)} alt="Ảnh kèm trả lời" loading="lazy" className="max-h-72 rounded-2xl object-cover" />
              </a>
            )}
            {c.status === "hidden" && <p className="text-sm text-red-700">Bình luận này đã bị ẩn.</p>}
            {mine && isQuestion && p.status === "open" && c.author_id !== userId && c.status === "ok" && (
              <SolveButton postId={p.id} commentId={c.id} defaultTitle={defaultTitle} />
            )}
            <div className="flex flex-wrap gap-3">
              {c.author_id === userId && !c.is_solution && (
                <form action={deleteComment}>
                  <input type="hidden" name="id" value={c.id} />
                  <button className="min-h-11 px-1 text-stone-600 underline"><Ico e="🗑" /> Xoá</button>
                </form>
              )}
              {c.author_id !== userId && <ReportButton commentId={c.id} what="bình luận" />}
            </div>
          </div>
        ))}
        {p.status !== "hidden" && <CommentForm postId={p.id} question={isQuestion} />}
      </section>
    </div>
  );
}

export default function PostPage({ params, searchParams }: PageProps<"/bang-tin/[id]">) {
  return (
    <div className="flex flex-col gap-4 pt-4">
      <Link href="/bang-tin" className="back"><Ico e="←" /> Bảng tin xóm</Link>
      <Suspense fallback={<Loading />}>
        <PostContent params={params} searchParams={searchParams as Promise<{ moi?: string }>} />
      </Suspense>
      <AppNav />
    </div>
  );
}
