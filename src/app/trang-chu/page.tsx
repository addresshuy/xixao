import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AppNav } from "@/components/app-nav";
import { Loading } from "@/components/loading";
import { PushToggle } from "@/components/push-toggle";
import { nextStepFor } from "@/lib/constants";
import { loadBoard } from "@/lib/price-board";
import { priceCrop, vnd } from "@/lib/prices";
import { activeMood } from "@/lib/moods";
import { getCurrentProfile } from "@/lib/supabase/server";
import { HomeHeader } from "./home-header";
import { FEED_KINDS, NewsFeed } from "./news-feed";

type Search = { loai?: string; xa?: string };

function href(loai: string | null, all: boolean) {
  const q = new URLSearchParams();
  if (loai) q.set("loai", loai);
  if (all) q.set("xa", "tat-ca");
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
  const loai = FEED_KINDS.some((k) => k.value === sp.loai) ? sp.loai! : null;
  const all = sp.xa === "tat-ca";

  const [{ count: unread }, board] = await Promise.all([
    supabase.from("notifications").select("id", { count: "exact", head: true }).eq("user_id", userId).is("read_at", null),
    loadBoard(supabase, profile),
  ]);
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
      <PushToggle compact />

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
        {chip(href(null, all), !loai, "✨", "Tất cả")}
        {FEED_KINDS.map((k) => chip(href(k.value, all), loai === k.value, k.icon, k.label))}
      </nav>
      <div className="flex rounded-2xl bg-stone-100 p-1 font-semibold" role="group" aria-label="Phạm vi">
        <Link href={href(loai, false)} scroll={false} aria-current={!all ? "true" : undefined} className={`flex-1 rounded-xl py-2 text-center ${!all ? "bg-white text-brand shadow-sm" : "text-stone-600"}`}>
          📍 Gần tôi
        </Link>
        <Link href={href(loai, true)} scroll={false} aria-current={all ? "true" : undefined} className={`flex-1 rounded-xl py-2 text-center ${all ? "bg-white text-brand shadow-sm" : "text-stone-600"}`}>
          🗺️ Mọi nơi
        </Link>
      </div>

      <NewsFeed supabase={supabase} viewer={{ ...profile!, id: userId }} loai={loai} all={all} />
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
