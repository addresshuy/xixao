import { Ico } from "@/components/ico";
import Link from "next/link";
import { AuthorRow } from "@/components/author-row";
import { KindBand } from "@/components/kind-band";
import { PostActions } from "@/app/bang-tin/post-actions";
import { cropLabelOf, postPhotoUrl, timeAgo, type Author, type Post } from "@/lib/feed";
import { pestPhotos } from "@/lib/pest-photos";
import { findPest } from "@/lib/pests";
import type { ReactionCounts, ReactionKey } from "@/lib/reactions";

/** Ảnh của bài; câu hỏi chưa có ảnh mà đã chọn sâu bệnh thì hiện ảnh mẫu trong Sổ tay, ghi rõ là ảnh mẫu. */
function Photos({ p }: { p: Post }) {
  const shown = p.photos.slice(0, 4);
  if (shown.length > 0) {
    return (
      <div className={`grid gap-1.5 ${shown.length === 1 ? "grid-cols-1" : "grid-cols-2"}`} data-testid="post-photos">
        {shown.map((ph, i) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={ph} src={postPhotoUrl(ph)} alt={`Ảnh ${i + 1}`} loading="lazy" className={`w-full rounded-2xl object-cover ${shown.length === 1 ? "max-h-80" : "aspect-square"}`} />
        ))}
      </div>
    );
  }
  const pest = p.kind === "hoi" && p.crop && p.pest_key ? findPest(p.crop, p.pest_key) : null;
  const sample = pest ? pestPhotos(pest.key)[0] : null;
  if (!pest || !sample) return null;
  return (
    <figure data-testid="sample-photo">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={sample.src} alt={`Ảnh mẫu ${pest.name}`} loading="lazy" className="max-h-60 w-full rounded-2xl object-cover" />
      <figcaption className="mt-1 text-sm text-stone-600">
        <b>Ảnh mẫu {pest.name}</b>, không phải ảnh ruộng người hỏi. Ảnh: {sample.author}, {sample.license}
      </figcaption>
    </figure>
  );
}

/**
 * Thẻ bài trên bảng tin xóm: dải màu theo loại, người đăng có ảnh và sao. Chạm nội dung để xem cả bài;
 * khen, trả lời ngay tại chỗ. Câu hỏi thì ảnh lên trước chữ.
 */
export function PostCard({ p, author, distance, mine = false, liked = null, counts }: {
  p: Post;
  author: Author | null;
  distance?: string | null;
  /** Bài của chính người xem. */
  mine?: boolean;
  /** Lời khen của mình cho bài này. */
  liked?: ReactionKey | null;
  counts?: ReactionCounts;
}) {
  const crop = cropLabelOf(p);
  const question = p.kind === "hoi";
  const photos = <Photos p={p} />;
  return (
    <article className="card flex flex-col gap-3">
      <KindBand kind={p.kind} right={timeAgo(p.created_at)} />
      <AuthorRow
        id={p.author_id}
        name={author?.full_name}
        avg={author?.rating_avg}
        count={author?.rating_count}
        expert={author?.expert}
        meta={[author?.commune ?? p.commune, distance?.toLowerCase()].filter(Boolean).join(", ")}
        mine={mine}
      />
      <Link href={`/bang-tin/${p.id}`} className="flex flex-col gap-3 active:scale-[.99]">
        {question && photos}
        {(crop || p.status === "solved") && (
          <div className="flex flex-wrap gap-2">
            {crop && <span className="tag">{crop}</span>}
            {p.status === "solved" && <span className="tag bg-green-100! text-green-900!"><Ico e="✅" /> Đã giải quyết</span>}
          </div>
        )}
        <p className="line-clamp-4 text-lg whitespace-pre-line">{p.body}</p>
        {!question && photos}
      </Link>
      {p.status !== "hidden" && <PostActions postId={p.id} kind={p.kind} likes={p.like_count} comments={p.comment_count} liked={liked} counts={counts} />}
    </article>
  );
}
