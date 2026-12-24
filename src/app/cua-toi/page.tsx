import { Ico } from "@/components/ico";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AppNav } from "@/components/app-nav";
import { Loading } from "@/components/loading";
import { PushToggle } from "@/components/push-toggle";
import type { Worker } from "@/components/worker-card";
import { nextStepFor, SKILLS } from "@/lib/constants";
import { activeMood } from "@/lib/moods";
import { getCurrentProfile } from "@/lib/supabase/server";
import { FarmerOverview } from "../trang-chu/farmer-overview";
import { HomeHeader } from "../trang-chu/home-header";
import { JobFeed } from "../trang-chu/job-feed";
import { WorkerOverview } from "../trang-chu/worker-overview";

/**
 * Mục "Của tôi" theo vai trò đăng ký: nông dân thấy ruộng, việc ruộng, thu chi;
 * người làm thấy trạng thái tìm việc, đánh giá, việc hợp với mình; thương lái sang "Đơn của tôi".
 */
async function MineContent({ searchParams }: { searchParams: Promise<{ loai?: string }> }) {
  const { supabase, userId, profile } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  const next = nextStepFor(profile);
  if (next !== "/trang-chu") redirect(next);
  if (profile!.role === "buyer") redirect("/cho/cua-toi");
  if (profile!.role === "hauler") redirect("/xe-cho");
  if (profile!.role === "dealer") redirect("/cua-hang");

  const { loai } = await searchParams;
  const mood = activeMood(profile);
  const { count: unread } = await supabase.from("notifications").select("id", { count: "exact", head: true }).eq("user_id", userId).is("read_at", null);
  const farmer = profile!.role === "farmer";
  const skill = SKILLS.some((s) => s.value === loai) ? loai! : null;

  return (
    <div className="flex flex-1 flex-col gap-5">
      <HomeHeader name={profile!.full_name} title={farmer ? "Ruộng của tôi" : "Việc của tôi"} unread={unread ?? 0} role={profile!.role} mood={activeMood(profile)} />
      <PushToggle compact />
      <Link href="/nha-minh" className="flex min-h-16 items-center gap-3 rounded-2xl border border-stone-200 bg-white px-4 py-3" data-testid="family-card">
        <span className="text-3xl" aria-hidden><Ico e="🏠" /></span>
        <span className="flex-1">
          <b className="block text-lg">Con cháu ở xa</b>
          <span className="text-stone-600">{farmer ? "Cho con cháu ở xa xem ruộng, góp tiền, bán hàng quê" : "Xem ruộng nhà ba mẹ ở quê, bán hàng quê cho bạn bè"}</span>
        </span>
        <span aria-hidden>›</span>
      </Link>
      {farmer ? (
        <FarmerOverview supabase={supabase} userId={userId} lat={profile!.lat} lng={profile!.lng} />
      ) : (
        <section className="flex flex-col gap-4">
          <WorkerOverview supabase={supabase} me={profile as unknown as Worker} mood={mood} role={profile!.role} />
          <h2 className="text-xl font-bold"><Ico e="👷" /> Việc gần bạn</h2>
          <JobFeed supabase={supabase} viewer={profile!} skill={skill} basePath="/cua-toi" />
        </section>
      )}
    </div>
  );
}

export default function MinePage({ searchParams }: PageProps<"/cua-toi">) {
  return (
    <>
      <Suspense fallback={<Loading />}>
        <MineContent searchParams={searchParams as Promise<{ loai?: string }>} />
      </Suspense>
      <AppNav />
    </>
  );
}
