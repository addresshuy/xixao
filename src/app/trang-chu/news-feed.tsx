import { contactPhone } from "@/lib/help";
import Link from "next/link";
import { ApplyButton } from "@/components/apply-button";
import { canApply, mineHrefFor } from "@/lib/xom";
import { ContactButtons } from "@/components/contact-buttons";
import { JOB_COLUMNS, JobCard, type Job } from "@/components/job-card";
import { ListingCard, RequestCard } from "@/components/listing-card";
import { PostCard } from "@/components/post-card";
import { todayVN } from "@/lib/constants";
import { AUTHOR_COLUMNS, NEAR_KM, POST_COLUMNS, POST_KINDS, type Author, type Post } from "@/lib/feed";
import { formatDistance, rankByProximity, type Place } from "@/lib/geo";
import { LISTING_COLUMNS, REQUEST_COLUMNS, type BuyRequest, type Listing } from "@/lib/market";
import { activeMood } from "@/lib/moods";
import { formatRating } from "@/lib/specialties";
import type { createClient } from "@/lib/supabase/server";

type Supabase = Awaited<ReturnType<typeof createClient>>;
type Viewer = Place & { id: string; role: string | null };

/** Các loại tin trên trang chủ, dùng cho hàng nút lọc (?loai=). */
export const FEED_KINDS = [
  { value: "viec", icon: "👷", label: "Việc làm" },
  { value: "ban", icon: "🧺", label: "Nông sản bán" },
  { value: "mua", icon: "🛻", label: "Cần mua" },
  ...POST_KINDS.map((k) => ({ value: k.value as string, icon: k.icon as string, label: (k.value === "hoi" ? "Hỏi đáp" : k.label) as string })),
];

type FeedJob = Job & {
  created_at: string;
  owner_id: string;
  owner: { full_name: string | null; phone: string | null; mood: string | null; mood_note: string | null; mood_at: string | null; rating_avg: number | null; rating_count: number | null } | null;
};
type FeedListing = Listing & { owner: { full_name: string | null; rating_avg: number | null; rating_count: number | null; expert: boolean } | null };
type FeedRequest = BuyRequest & { buyer: { full_name: string | null; rating_avg: number | null; rating_count: number | null } | null };
type FeedPost = Post & { author: Author | null };

type Item =
  | { kind: "viec"; at: string; row: FeedJob }
  | { kind: "ban"; at: string; row: FeedListing }
  | { kind: "mua"; at: string; row: FeedRequest }
  | { kind: "post"; at: string; row: FeedPost };

const LIMIT = 80;
/** Mỗi lần hiện 15 tin, bấm "Xem thêm" hiện thêm 15 (trang chủ đỡ dài, đỡ vuốt). */
export const PAGE = 15;

/**
 * Bảng tin trang chủ: việc làm, nông sản đang bán, tin cần mua, bài hỏi đáp / kinh nghiệm / khoe mùa / rao vặt,
 * mới nhất trước. Mặc định chỉ tin gần mình (20 km, không có toạ độ thì cùng xã / huyện).
 */
export async function NewsFeed({
  supabase,
  viewer,
  loai,
  all,
  members = null,
  pages = 1,
  moreHref,
}: {
  supabase: Supabase;
  viewer: Viewer;
  loai: string | null;
  all: boolean;
  /** Lọc "Trong ấp": chỉ tin của các nhà trong ấp (kể cả mình). */
  members?: Set<string> | null;
  /** Số lần đã bấm "Xem thêm" + 1. */
  pages?: number;
  /** Link hiện thêm tin (trang kế). */
  moreHref?: string;
}) {
  const want = (k: string) => !loai || loai === k;
  const wantPost = !loai || POST_KINDS.some((k) => k.value === loai);
  const since = todayVN(-30);
  const empty = Promise.resolve({ data: [] as unknown[] });

  const [jobs, listings, requests, posts, apps] = await Promise.all([
    want("viec")
      ? supabase
          .from("jobs")
          .select(`${JOB_COLUMNS}, created_at, owner_id, owner:profiles!jobs_owner_id_fkey(full_name, phone, mood, mood_note, mood_at, rating_avg, rating_count)`)
          .eq("status", "open")
          .gte("work_date", todayVN())
          .neq("owner_id", viewer.id)
          .order("created_at", { ascending: false })
          .limit(150)
      : empty,
    want("ban")
      ? supabase
          .from("produce_listings")
          .select(`${LISTING_COLUMNS}, owner:profiles!produce_listings_owner_id_fkey(full_name, rating_avg, rating_count, expert)`)
          .eq("status", "open")
          .neq("owner_id", viewer.id)
          .gte("ready_from", todayVN(-60))
          .order("created_at", { ascending: false })
          .limit(150)
      : empty,
    want("mua")
      ? supabase
          .from("buy_requests")
          .select(`${REQUEST_COLUMNS}, buyer:profiles!buy_requests_buyer_id_fkey(full_name, rating_avg, rating_count)`)
          .eq("status", "open")
          .neq("buyer_id", viewer.id)
          .order("created_at", { ascending: false })
          .limit(150)
      : empty,
    wantPost
      ? (() => {
          let q = supabase
            .from("posts")
            .select(`${POST_COLUMNS}, author:profiles!posts_author_id_fkey(${AUTHOR_COLUMNS})`)
            .neq("status", "hidden")
            .gte("created_at", since)
            .order("created_at", { ascending: false })
            .limit(150);
          if (loai) q = q.eq("kind", loai);
          return q;
        })()
      : empty,
    viewer.role !== "buyer" && want("viec")
      ? supabase.from("applications").select("job_id, status").eq("worker_id", viewer.id).in("status", ["pending", "chosen"])
      : empty,
  ]);

  const items: Item[] = [
    ...((jobs.data ?? []) as FeedJob[]).map((row) => ({ kind: "viec" as const, at: row.created_at, row })),
    ...((listings.data ?? []) as FeedListing[]).map((row) => ({ kind: "ban" as const, at: row.created_at, row })),
    ...((requests.data ?? []) as FeedRequest[]).map((row) => ({ kind: "mua" as const, at: row.created_at, row })),
    ...((posts.data ?? []) as FeedPost[]).map((row) => ({ kind: "post" as const, at: row.created_at, row })),
  ];
  const appStatus = new Map(((apps.data ?? []) as { job_id: string; status: string }[]).map((a) => [a.job_id, a.status]));

  const authorOf = (it: Item) =>
    it.kind === "viec" ? it.row.owner_id : it.kind === "ban" ? it.row.owner_id : it.kind === "mua" ? it.row.buyer_id : it.row.author_id;
  // Khoảng cách; giữ thứ tự mới nhất trước
  const district = (viewer.district ?? "").trim().toLowerCase();
  const shown = rankByProximity(
    viewer,
    items.map((it) => ({ ...it, lat: it.row.lat ?? null, lng: it.row.lng ?? null, commune: it.row.commune ?? null, district: it.row.district ?? null })),
  )
    .filter((r) => {
      if (members) return members.has(authorOf(r.item));
      if (all || (r.item.kind === "post" && r.item.row.author_id === viewer.id)) return true;
      if (r.km != null) return r.km <= NEAR_KM;
      return r.sameCommune || (district !== "" && district === (r.item.district ?? "").trim().toLowerCase());
    })
    .sort((a, b) => b.item.at.localeCompare(a.item.at))
    .slice(0, LIMIT);
  const total = shown.length;
  const visible = shown.slice(0, PAGE * pages);

  // Bài mình đã bấm Hay (nút Hay trên thẻ sáng lên)
  const postIds = visible.filter((r) => r.item.kind === "post").map((r) => r.item.row.id as string);
  const { data: likedRows } = postIds.length
    ? await supabase.from("post_likes").select("post_id").eq("user_id", viewer.id).in("post_id", postIds)
    : { data: [] };
  const liked = new Set((likedRows ?? []).map((x) => x.post_id as string));

  const tag = (icon: string, text: string) => (
    <p className="mb-1 flex items-center gap-1 text-sm font-semibold text-stone-600">
      <span aria-hidden>{icon}</span> {text}
    </p>
  );

  return (
    <ul className="flex flex-col gap-4" data-testid="home-feed">
      {shown.length === 0 && (
        <li className="rounded-2xl bg-stone-50 p-4 text-lg text-stone-700">
          Chưa có tin nào {members ? "trong ấp " : all ? "" : "gần bạn "}. Bạn đăng tin đầu tiên cho xóm nhé!
        </li>
      )}
      {visible.map(({ item: it, km, sameCommune }) => {
        const distance = it.kind === "post" && it.row.author_id === viewer.id ? null : formatDistance(km, sameCommune);
        if (it.kind === "viec") {
          const j = it.row;
          return (
            <li key={`v${j.id}`} data-kind="viec">
              {tag("👷", "Tìm người làm")}
              <JobCard
                job={j}
                distance={distance}
                ownerName={j.owner?.full_name}
                ownerRating={formatRating(j.owner?.rating_avg, j.owner?.rating_count)}
                ownerMood={activeMood(j.owner)}
              >
                <ContactButtons toId={j.owner_id} phone={contactPhone(j.for_phone, j.owner?.phone)} jobId={j.id} />
                {canApply(viewer.role, j.pay_kind) && <ApplyButton jobId={j.id} status={appStatus.get(j.id) ?? null} clash={null} mineHref={mineHrefFor(viewer.role)} />}
              </JobCard>
            </li>
          );
        }
        if (it.kind === "ban") {
          const l = it.row;
          return (
            <li key={`b${l.id}`} data-kind="ban">
              {tag("🧺", "Bán nông sản")}
              <ListingCard
                l={l}
                distance={distance}
                ownerName={l.owner?.full_name}
                ownerRating={formatRating(l.owner?.rating_avg, l.owner?.rating_count)}
                ownerExpert={!!l.owner?.expert}
              />
            </li>
          );
        }
        if (it.kind === "mua") {
          const r = it.row;
          return (
            <li key={`m${r.id}`} data-kind="mua">
              {tag("🛻", "Thương lái cần mua")}
              <RequestCard r={r} distance={distance} buyerName={r.buyer?.full_name} buyerRating={formatRating(r.buyer?.rating_avg, r.buyer?.rating_count)} />
            </li>
          );
        }
        const p = it.row;
        return (
          <li key={`p${p.id}`} data-kind={p.kind}>
            <PostCard p={p} author={p.author} distance={distance} liked={liked.has(p.id)} />
          </li>
        );
      })}
      {visible.length < total && moreHref && (
        <li>
          <Link href={moreHref} scroll={false} className="btn-soft w-full" data-testid="feed-more">
            Xem thêm tin ({Math.min(PAGE, total - visible.length)} tin nữa)
          </Link>
        </li>
      )}
      {visible.length === total && total === LIMIT && (
        <li className="text-center">
          <Link href="/bang-tin" className="font-semibold text-brand underline">Xem thêm bài trên Bảng tin xóm</Link>
        </li>
      )}
    </ul>
  );
}
