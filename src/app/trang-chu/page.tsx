import { AppNav } from "@/components/app-nav";
import { Suspense } from "react";
import { Loading } from "@/components/loading";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/supabase/server";
import { nextStepFor, SKILLS } from "@/lib/constants";
import { JobFeed } from "./job-feed";
import { FarmerOverview } from "./farmer-overview";
import { WorkerOverview } from "./worker-overview";
import type { Worker } from "@/components/worker-card";
import { PushToggle } from "@/components/push-toggle";
import { activeMood } from "@/lib/moods";

async function HomeFeedContent({ searchParams }: { searchParams: Promise<{ loai?: string }> }) {
  const { supabase, userId, profile } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  const next = nextStepFor(profile);
  if (next !== "/trang-chu") redirect(next);
  if (profile!.role === "buyer") redirect("/cho");

  const { loai } = await searchParams;
  const mood = activeMood(profile);
  const { count: unread } = await supabase
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .is("read_at", null);
  const skill = SKILLS.some((s) => s.value === loai) ? loai! : null;
  const farmer = profile!.role === "farmer";

  return (
    <div className="flex flex-1 flex-col gap-5">
      <header className="flex items-center gap-3">
        <Link href="/ho-so" className="block h-13 w-13 shrink-0 overflow-hidden rounded-full border-3 border-mint" aria-label="Hồ sơ">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/nhan-vat/avatar-nam.webp" alt="" className="h-full w-full object-cover" />
        </Link>
        <h1 className="min-w-0 flex-1 text-2xl leading-tight font-extrabold text-brand">
          <span className="block truncate text-base font-medium text-stone-600">Chào {profile!.full_name}</span>
          {farmer ? "Ruộng nhà mình" : "Việc gần nhà"}
        </h1>
        <Link
          href="/thong-bao"
          className="relative flex h-13 w-13 shrink-0 items-center justify-center rounded-full bg-mint text-brand"
          aria-label={unread ? `Thông báo, ${unread} chưa đọc` : "Thông báo"}
        >
          <svg viewBox="0 0 24 24" aria-hidden className="h-6 w-6 fill-none stroke-current stroke-2">
            <path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10 21a2 2 0 0 0 4 0" />
          </svg>
          {!!unread && (
            <span className="absolute -top-1 -right-1 min-w-6 rounded-full border-2 border-white bg-red-600 px-1 text-center text-xs leading-5 font-bold text-white">
              {unread > 9 ? "9+" : unread}
            </span>
          )}
        </Link>
      </header>

      <PushToggle compact />

      {farmer ? (
        <FarmerOverview supabase={supabase} userId={userId} mood={mood} lat={profile!.lat} lng={profile!.lng} />
      ) : (
        <section className="flex flex-col gap-4">
          {profile!.role === "worker" && <WorkerOverview supabase={supabase} me={profile as unknown as Worker} mood={mood} />}
          <JobFeed supabase={supabase} viewer={profile!} skill={skill} />
        </section>
      )}
    </div>
  );
}

export default function HomeFeed({ searchParams }: PageProps<"/trang-chu">) {
  return (
    <>
      <Suspense fallback={<Loading />}>
        <HomeFeedContent searchParams={searchParams as Promise<{ loai?: string }>} />
      </Suspense>
      <AppNav />
    </>
  );
}
