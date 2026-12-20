import { Suspense } from "react";
import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { AppNav } from "@/components/app-nav";
import { Loading } from "@/components/loading";
import { PushToggle } from "@/components/push-toggle";
import { AlertCard } from "@/components/alert-card";
import { loadAlerts } from "@/lib/alerts";
import { TaskRow } from "@/components/task-row";
import { loadUpcoming } from "@/lib/community";
import { nextStepFor, todayVN } from "@/lib/constants";
import { loadBoard } from "@/lib/price-board";
import { priceCrop, vnd } from "@/lib/prices";
import { activeMood } from "@/lib/moods";
import { getCurrentProfile } from "@/lib/supabase/server";
import { HomeHeader } from "./home-header";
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
  const hamlet = await loadHamlet(supabase, profile!.hamlet_id);
  const scope: Scope = sp.xa === "tat-ca" ? "tat-ca" : sp.xa === "ap" && hamlet ? "ap" : "gan";
  const all = scope === "tat-ca";
  const pages = Math.min(Math.max(1, Number.parseInt(sp.xem ?? "1", 10) || 1), 6);
  const members = scope === "ap" && hamlet ? await hamletMemberIds(supabase, hamlet.id) : null;

  const [{ count: unread }, board, alerts, tasks] = await Promise.all([
    supabase.from("notifications").select("id", { count: "exact", head: true }).eq("user_id", userId).is("read_at", null),
    loadBoard(supabase, profile),
    loadAlerts(supabase, profile!, { limit: 2 }),
    profile!.hamlet_id ? loadUpcoming(supabase, todayVN(), 10) : Promise.resolve([]),
  ]);
  // Việc chung trong ấp mình, 7 ngày tới
  const soon = tasks.filter((t) => t.hamlet_id === profile!.hamlet_id && t.work_date <= todayVN(7)).slice(0, 2);
  const prices = board.filter((r) => r.median != null && priceCrop(r.crop)).slice(0, 6);

  const chip = (to: string, on: boolean, icon: string, text: string) => (
    <Link key={to + text} href={to} scroll={false} aria-current={on ? "true" : undefined} className={`chip ${on ? "bg-brand! text-white!" : ""}`}>
      <span className="chip-icon" aria-hidden>{icon}</span>
      <span className="whitespace-nowrap">{text}</span>
    </Link>
  );

  return (
    <div className="flex flex-1 flex-col gap-4">
      <HomeHeader name={profile!.full_name} title="Tin quanh xóm" unread={unread ?? 0} role={profile!.role} mood={activeMood(profile)} />
      {invite && (
        <Link href="/nha-minh/vao" className="rounded-2xl border-2 border-brand bg-mint px-4 py-3 text-lg font-semibold text-brand-dark" data-testid="family-invite-banner">
          🏠 Bạn có lời mời vào Nhà mình. Chạm để xem ›
        </Link>
      )}
      <PushToggle compact />

      {alerts.length > 0 && (
        <section className="flex flex-col gap-2" aria-label="Báo nhanh quanh đây" data-testid="home-alerts">
          {alerts.map((a) => (
            <AlertCard key={a.id} a={a} compact />
          ))}
          <Link href="/bao-nhanh" className="text-right font-semibold text-brand underline">Xem tất cả tin báo nhanh ›</Link>
        </section>
      )}
      {soon.length > 0 && (
        <section className="flex flex-col gap-2" aria-label="Việc chung của xóm" data-testid="home-community">
          {soon.map((t) => (
            <TaskRow key={t.id} t={t} count={-1} />
          ))}
        </section>
      )}

      <Link href="/gia" className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none]" aria-label="Giá nông sản quanh đây" data-testid="home-prices">
        <span className="flex shrink-0 items-center gap-1 rounded-2xl bg-amber-50 px-3 py-2 font-bold text-amber-900">💹 Giá hôm nay</span>
        {prices.length === 0 ? (
          <span className="flex shrink-0 items-center rounded-2xl bg-stone-50 px-3 py-2 text-stone-600">Chưa có ai báo giá gần bạn · Báo giá ›</span>
        ) : (
          prices.map((r) => (
            <span key={r.crop} className="flex shrink-0 items-center gap-1 rounded-2xl border border-stone-200 bg-white px-3 py-2">
              <span aria-hidden>{priceCrop(r.crop)!.icon}</span>
              <span className="font-semibold">{priceCrop(r.crop)!.label}</span>
              <span className="font-extrabold text-brand">{vnd(r.median!)}</span>
            </span>
          ))
        )}
      </Link>

      <nav className="relative -mx-5 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none]" aria-label="Lọc loại tin">
        {chip(href(null, scope), !loai, "✨", "Tất cả")}
        {FEED_KINDS.map((k) => chip(href(k.value, scope), loai === k.value, k.icon, k.label))}
      </nav>
      <div className="flex rounded-2xl bg-stone-100 p-1 font-semibold" role="group" aria-label="Phạm vi">
        {(hamlet ? (["ap", "gan", "tat-ca"] as Scope[]) : (["gan", "tat-ca"] as Scope[])).map((sc) => (
          <Link
            key={sc}
            href={href(loai, sc)}
            scroll={false}
            aria-current={scope === sc ? "true" : undefined}
            className={`flex-1 rounded-xl py-2 text-center ${scope === sc ? "bg-white text-brand shadow-sm" : "text-stone-600"}`}
          >
            {sc === "ap" ? "🏡 Trong ấp" : sc === "gan" ? "📍 Gần tôi" : "🗺️ Mọi nơi"}
          </Link>
        ))}
      </div>
      {scope === "ap" && hamlet && (
        <Link href={`/ap/${hamlet.id}`} className="-mt-2 flex items-center justify-between rounded-2xl bg-mint px-4 py-2 font-semibold text-brand-dark">
          Tin của bà con {hamlet.name} <span>Trang ấp ›</span>
        </Link>
      )}
      {!hamlet && profile!.role !== "buyer" && (
        <Link href="/ap/chon" className="-mt-2 rounded-2xl bg-amber-50 px-4 py-3 text-amber-950" data-testid="ask-hamlet">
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
