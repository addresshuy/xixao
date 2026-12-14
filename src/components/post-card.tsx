import Link from "next/link";
import { ExpertBadge } from "@/components/expert-badge";
import { cropLabelOf, postKind, postPhotoUrl, timeAgo, type Author, type Post } from "@/lib/feed";

/** Thẻ bài trên bảng tin xóm. Chạm vào để xem và bình luận. */
export function PostCard({ p, author, distance }: { p: Post; author: Author | null; distance?: string | null }) {
  const k = postKind(p.kind);
  const crop = cropLabelOf(p);
  const shown = p.photos.slice(0, 4);
  return (
    <Link href={`/bang-tin/${p.id}`} className="card flex flex-col gap-3 active:scale-[.99]">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-lg leading-tight font-bold">
            {author?.full_name ?? "Bà con"}
            {author?.expert && <ExpertBadge />}
          </p>
          <p className="text-stone-600">
            {[author?.commune ?? p.commune, distance, timeAgo(p.created_at)].filter(Boolean).join(" · ")}
          </p>
        </div>
        <span className="tag shrink-0">{k.icon} {k.label}</span>
      </div>
      {(crop || p.status === "solved") && (
        <div className="flex flex-wrap gap-2">
          {crop && <span className="tag">{crop}</span>}
          {p.status === "solved" && <span className="tag bg-green-100! text-green-900!">✅ Đã giải quyết</span>}
        </div>
      )}
      <p className="line-clamp-4 text-lg whitespace-pre-line">{p.body}</p>
      {shown.length > 0 && (
        <div className={`grid gap-1.5 ${shown.length === 1 ? "grid-cols-1" : "grid-cols-2"}`}>
          {shown.map((ph, i) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={ph} src={postPhotoUrl(ph)} alt={`Ảnh ${i + 1}`} loading="lazy" className={`w-full rounded-2xl object-cover ${shown.length === 1 ? "max-h-80" : "aspect-square"}`} />
          ))}
        </div>
      )}
      <p className="flex gap-5 font-semibold text-stone-600">
        <span>👍 {p.like_count} Hay</span>
        <span>💬 {p.comment_count} {p.kind === "hoi" ? "trả lời" : "bình luận"}</span>
      </p>
    </Link>
  );
}
