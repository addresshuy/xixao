import { Suspense } from "react";
import { Loading } from "@/components/loading";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentProfile } from "@/lib/supabase/server";
import { nextStepFor, ROLES, SKILLS } from "@/lib/constants";
import { JobFeed } from "./job-feed";
import { FarmerOverview } from "./farmer-overview";
import { signOut } from "./actions";
import { MoodCard } from "./mood-card";
import { activeMood } from "@/lib/moods";

async function HomeFeedContent({ searchParams }: { searchParams: Promise<{ loai?: string }> }) {
  const { supabase, userId, profile } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  const next = nextStepFor(profile);
  if (next !== "/trang-chu") redirect(next);

  const role = ROLES.find((r) => r.value === profile!.role)!;
  const { loai } = await searchParams;
  const mood = activeMood(profile);
  const skill = SKILLS.some((s) => s.value === loai) ? loai! : null;

  return (
    <div className="flex flex-1 flex-col gap-6 pt-4">
      <header className="flex items-center justify-between">
        <div>
          <p className="text-stone-600">Xin chào</p>
          <h1 className="text-2xl font-bold">
            {profile!.full_name}
            {mood && (
              <span className="ml-2 align-middle text-2xl" title={mood.label} aria-label={mood.label}>
                {mood.icon}
              </span>
            )}
          </h1>
        </div>
        <Link href="/ho-so" className="rounded-full bg-white p-3 text-3xl shadow-sm" aria-label="Hồ sơ">
          {role.icon}
        </Link>
      </header>

      {profile!.role === "farmer" ? (
        <section className="flex flex-col gap-3">
          <FarmerOverview supabase={supabase} userId={userId} mood={mood} lat={profile!.lat} lng={profile!.lng} />
          <MoodCard mood={mood} />
          <Link href="/dang-viec" className="btn-primary text-center">
            + Đăng việc cần người
          </Link>
          <Link
            href="/ruong-cua-toi"
            className="rounded-2xl bg-white px-5 py-4 text-center text-lg font-semibold shadow-sm"
          >
            🌾 Ruộng của tôi
          </Link>
          <Link
            href="/viec-cua-toi"
            className="rounded-2xl bg-white px-5 py-4 text-center text-lg font-semibold shadow-sm"
          >
            📋 Việc tôi đã đăng
          </Link>
          <Link
            href="/doi-dich-vu"
            className="rounded-2xl bg-white px-5 py-4 text-center text-lg font-semibold shadow-sm"
          >
            🚜 Tìm đội máy gần tôi
          </Link>
        </section>
      ) : (
        <JobFeed supabase={supabase} viewer={profile!} skill={skill} />
      )}

      <form action={signOut} className="mt-auto">
        <button className="w-full py-3 text-stone-600 underline">Đăng xuất</button>
      </form>
    </div>
  );
}

export default function HomeFeed({ searchParams }: PageProps<"/trang-chu">) {
  return (
    <Suspense fallback={<Loading />}>
      <HomeFeedContent searchParams={searchParams as Promise<{ loai?: string }>} />
    </Suspense>
  );
}
