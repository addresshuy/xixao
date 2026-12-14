import { Suspense } from "react";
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

  const { loai } = await searchParams;
  const mood = activeMood(profile);
  const { count: unread } = await supabase.from("notifications").select("id", { count: "exact", head: true }).eq("user_id", userId).is("read_at", null);
  const farmer = profile!.role === "farmer";
  const skill = SKILLS.some((s) => s.value === loai) ? loai! : null;

  return (
    <div className="flex flex-1 flex-col gap-5">
      <HomeHeader name={profile!.full_name} title={farmer ? "Ruộng nhà mình" : "Việc của tôi"} unread={unread ?? 0} role={profile!.role} mood={activeMood(profile)} />
      <PushToggle compact />
      {farmer ? (
        <FarmerOverview supabase={supabase} userId={userId} lat={profile!.lat} lng={profile!.lng} />
      ) : (
        <section className="flex flex-col gap-4">
          <WorkerOverview supabase={supabase} me={profile as unknown as Worker} mood={mood} role={profile!.role} />
          <h2 className="text-xl font-bold">👷 Việc gần bạn</h2>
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
