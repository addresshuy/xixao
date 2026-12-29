import { Ico } from "@/components/ico";
import { Suspense } from "react";
import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { AppNav } from "@/components/app-nav";
import { Loading } from "@/components/loading";
import { PushToggle } from "@/components/push-toggle";
import { TaskRow } from "@/components/task-row";
import { loadUpcoming } from "@/lib/community";
import { nextStepFor, todayVN } from "@/lib/constants";
import { activeMood } from "@/lib/moods";
import { countUnread, getCurrentProfile } from "@/lib/supabase/server";
import { DealTodo, PendingCalls } from "@/components/pending-calls";
import { TripSuggestions } from "../lich-cho/trip-suggestions";
import { FeedFilters } from "./feed-filters";
import { HomeHeader } from "./home-header";
import { MyHauls } from "@/components/my-hauls";
import { InfoRow } from "./info-row";
import { hamletMemberIds, loadHamlet } from "@/lib/xom";
import { FEED_KINDS, NewsFeed } from "./news-feed";

type Search = { loai?: string; xa?: string; xem?: string };

type Scope = "gan" | "ap" | "tat-ca";

function href(loai: string | null, scope: Scope, pages = 1) {
  const q = new URLSearchParams();
  if (loai) q.set("loai", loai);
  if (scope !== "gan") q.set("xa", scope);
  if (pages > 1) q.set("xem", String(pages));
  const s = q.toString();
  return s ? `/trang-chu?${s}` : "/trang-chu";
}

/** Trang chủ cho mọi vai trò: bảng tin chung gần mình. Phần riêng (ruộng, việc đã nhận, đơn) ở mục "Của tôi". */
async function HomeContent({ searchParams }: { searchParams: Promise<Search> }) {
  const { supabase, userId, profile } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  const next = nextStepFor(profile);
  if (next !== "/trang-chu") redirect(next);
  const sp = await searchParams;
  const invite = /^[a-z0-9]{10}$/.test((await cookies()).get("xx-nha")?.value ?? "");
  const loai = FEED_KINDS.some((k) => k.value === sp.loai) ? sp.loai! : null;
  const [hamlet, unread, tasks] = await Promise.all([
    loadHamlet(supabase, profile!.hamlet_id),
    countUnread(),
    profile!.hamlet_id ? loadUpcoming(supabase, todayVN(), 10) : Promise.resolve([]),
  ]);
  const scope: Scope = sp.xa === "tat-ca" ? "tat-ca" : sp.xa === "ap" && hamlet ? "ap" : "gan";
  const all = scope === "tat-ca";
  const pages = Math.min(Math.max(1, Number.parseInt(sp.xem ?? "1", 10) || 1), 6);
  const members = scope === "ap" && hamlet ? await hamletMemberIds(supabase, hamlet.id) : null;

  // Việc chung trong ấp mình, 7 ngày tới
  const soon = tasks.filter((t) => t.hamlet_id === profile!.hamlet_id && t.work_date <= todayVN(7)).slice(0, 2);
  return (
    <div className="flex flex-1 flex-col gap-4">
      <HomeHeader name={profile!.full_name} title="Tin quanh xóm" unread={unread} role={profile!.role} mood={activeMood(profile)} />
      {invite && (
        <Link href="/nha-minh/vao" className="rounded-2xl border-2 border-brand bg-mint px-4 py-3 text-lg font-semibold text-brand-dark" data-testid="family-invite-banner">
          <Ico e="🏠" /> Người nhà mời bạn xem ruộng nhà. Chạm để xem ›
        </Link>
      )}
      <Suspense fallback={null}>
        <PendingCalls supabase={supabase} userId={userId} role={profile!.role} />
        <DealTodo supabase={supabase} userId={userId} />
        <MyHauls />
      </Suspense>
      <PushToggle compact />

      {profile!.role === "buyer" && !loai && (
        <Link href="/thu-mua" className="flex items-center gap-3 rounded-2xl border border-stone-200 bg-white p-4" data-testid="to-stall">
          <span className="text-3xl text-brand"><Ico e="🏪" /></span>
          <span className="min-w-0 flex-1"><b className="block text-lg leading-tight">Quầy thu mua của tôi</b>Bảng giá, hàng bà con chào, hàng sắp về</span>
          <span className="text-2xl text-stone-400" aria-hidden>›</span>
        </Link>
      )}
      {profile!.role === "hauler" && !loai && (
        <Suspense fallback={<div className="h-60" aria-hidden />}>
          <TripSuggestions />
        </Suspense>
      )}
      <Suspense fallback={<div className="h-40" aria-hidden />}>
        <InfoRow supabase={supabase} me={{ ...profile!, id: userId }} />
      </Suspense>
      {soon.length > 0 && (
        <section className="flex flex-col gap-2" aria-label="Việc chung của xóm" data-testid="home-community">
          {soon.map((t) => (
            <TaskRow key={t.id} t={t} count={-1} />
          ))}
        </section>
      )}

      <FeedFilters
        loai={loai ?? ""}
        scope={scope}
        kinds={FEED_KINDS.map((k) => ({ value: k.value, label: k.label }))}
        scopes={[...(hamlet ? [{ value: "ap", label: "Trong ấp" }] : []), { value: "gan", label: "Gần tôi" }, { value: "tat-ca", label: "Mọi nơi" }]}
      />
      {scope === "ap" && hamlet && (
        <Link href={`/ap/${hamlet.id}`} className="flex items-center justify-between rounded-2xl bg-mint px-4 py-2 font-semibold text-brand-dark">
          Tin của bà con {hamlet.name} <span>Trang ấp ›</span>
        </Link>
      )}
      {!hamlet && profile!.role !== "buyer" && (
        <Link href="/ap/chon" className="rounded-2xl bg-amber-50 px-4 py-3 text-amber-950" data-testid="ask-hamlet">
          <b>Nhà mình ở ấp nào?</b> Chọn ấp để xem tin trong ấp và đổi công với hàng xóm. <span className="font-semibold text-brand underline">Chọn ấp ›</span>
        </Link>
      )}

      <NewsFeed supabase={supabase} viewer={{ ...profile!, id: userId }} loai={loai} all={all} members={members} pages={pages} moreHref={href(loai, scope, pages + 1)} />
    </div>
  );
}

export default function HomePage({ searchParams }: PageProps<"/trang-chu">) {
  return (
    <>
      <Suspense fallback={<Loading />}>
        <HomeContent searchParams={searchParams as Promise<Search>} />
      </Suspense>
      <AppNav />
    </>
  );
}
