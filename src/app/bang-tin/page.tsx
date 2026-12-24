import { Ico } from "@/components/ico";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AppNav } from "@/components/app-nav";
import { Loading } from "@/components/loading";
import { PostCard } from "@/components/post-card";
import { nextStepFor } from "@/lib/constants";
import { AUTHOR_COLUMNS, NEAR_KM, POST_COLUMNS, POST_KINDS, type Author, type Post } from "@/lib/feed";
import { formatDistance, rankByProximity } from "@/lib/geo";
import { getCurrentProfile } from "@/lib/supabase/server";

type Row = Post & { author: Author | null };
type Search = { loai?: string; xa?: string };

function href(loai: string | null, all: boolean) {
  const q = new URLSearchParams();
  if (loai) q.set("loai", loai);
  if (all) q.set("xa", "tat-ca");
  const s = q.toString();
  return s ? `/bang-tin?${s}` : "/bang-tin";
}

/** Bảng tin xóm: bài mới nhất trước, mặc định chỉ bài gần mình (20 km / cùng xã, huyện). */
async function FeedContent({ searchParams }: { searchParams: Promise<Search> }) {
  const { supabase, userId, profile } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  const next = nextStepFor(profile);
  if (next !== "/trang-chu") redirect(next);
  const sp = await searchParams;
  const loai = POST_KINDS.some((k) => k.value === sp.loai) ? sp.loai! : null;
  const all = sp.xa === "tat-ca";

  let q = supabase
    .from("posts")
    .select(`${POST_COLUMNS}, author:profiles!posts_author_id_fkey(${AUTHOR_COLUMNS})`)
    .neq("status", "hidden")
    .order("created_at", { ascending: false })
    .limit(150);
  if (loai) q = q.eq("kind", loai);
  const { data, error } = await q;
  const rows = (data ?? []) as unknown as Row[];
  // Giữ thứ tự mới nhất; chỉ dùng rankByProximity để tính khoảng cách
  const near = new Map(rankByProximity(profile!, rows).map((r) => [r.item.id, r]));
  const district = (profile!.district ?? "").trim().toLowerCase();
  const shown = rows.filter((p) => {
    if (all || p.author_id === userId) return true;
    const r = near.get(p.id)!;
    if (r.km != null) return r.km <= NEAR_KM;
    return r.sameCommune || (district !== "" && district === (p.district ?? "").trim().toLowerCase());
  });

  // Bài mình đã bấm Hay (để nút Hay trên thẻ sáng lên)
  const { data: likedRows } = shown.length
    ? await supabase.from("post_likes").select("post_id").eq("user_id", userId).in("post_id", shown.map((p) => p.id))
    : { data: [] };
  const liked = new Set((likedRows ?? []).map((x) => x.post_id as string));

  const chip = (to: string, on: boolean, icon: string, text: string) => (
    <Link key={to + text} href={to} scroll={false} aria-current={on ? "true" : undefined} className={`chip ${on ? "bg-brand! text-white!" : ""}`}>
      <span className="chip-icon" aria-hidden><Ico e={icon} /></span>
      <span className="whitespace-nowrap">{text}</span>
    </Link>
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3">
        <Link href="/bang-tin/dang?loai=hoi" className="flex min-h-16 items-center justify-center gap-2 rounded-2xl bg-brand px-3 text-lg font-bold text-white">
          <Ico e="🙋" /> Hỏi bà con
        </Link>
        <Link href="/bang-tin/dang" className="flex min-h-16 items-center justify-center gap-2 rounded-2xl bg-mint px-3 text-lg font-bold text-brand">
          <Ico e="✏" /> Viết bài
        </Link>
      </div>
      <nav className="relative -mx-5 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none]" aria-label="Lọc loại bài">
        {chip(href(null, all), !loai, "✨", "Tất cả")}
        {POST_KINDS.map((k) => chip(href(k.value, all), loai === k.value, k.icon, k.label))}
      </nav>
      <div className="flex rounded-2xl bg-stone-100 p-1 font-semibold" role="group" aria-label="Phạm vi">
        <Link href={href(loai, false)} aria-current={!all ? "true" : undefined} className={`flex-1 rounded-xl py-2 text-center ${!all ? "bg-white text-brand border border-stone-200" : "text-stone-600"}`}>
          <Ico e="📍" /> Gần tôi
        </Link>
        <Link href={href(loai, true)} aria-current={all ? "true" : undefined} className={`flex-1 rounded-xl py-2 text-center ${all ? "bg-white text-brand border border-stone-200" : "text-stone-600"}`}>
          <Ico e="🗺" /> Mọi nơi
        </Link>
      </div>
      {error && <p className="text-red-700">Chưa tải được bảng tin. Bạn kéo xuống để thử lại.</p>}
      {!error && shown.length === 0 && (
        <div className="rounded-2xl bg-stone-50 p-4 text-lg text-stone-700">
          <p>Chưa có bài nào {all ? "" : "gần bạn "}. Bạn đăng bài đầu tiên cho xóm nhé!</p>
          {!all && <Link href={href(loai, true)} className="mt-2 inline-block font-semibold text-brand underline">Xem bài ở mọi nơi</Link>}
        </div>
      )}
      <ul className="flex flex-col gap-4">
        {shown.map((p) => {
          const r = near.get(p.id)!;
          return (
            <li key={p.id}>
              <PostCard p={p} author={p.author} liked={liked.has(p.id)} distance={p.author_id === userId ? null : formatDistance(r.km, r.sameCommune)} />
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export default function FeedPage({ searchParams }: PageProps<"/bang-tin">) {
  return (
    <div className="flex flex-col gap-4 pt-4">
      <div>
        <h1 className="text-3xl font-bold text-brand"><Ico e="🏡" /> Bảng tin xóm</h1>
        <p className="text-stone-600">Hỏi bà con, chia sẻ kinh nghiệm, khoe mùa, rao vặt.</p>
      </div>
      <Suspense fallback={<Loading />}>
        <FeedContent searchParams={searchParams as Promise<Search>} />
      </Suspense>
      <AppNav />
    </div>
  );
}
