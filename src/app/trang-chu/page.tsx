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
import { signOut } from "./actions";
import { PushToggle } from "@/components/push-toggle";
import { activeMood } from "@/lib/moods";

async function HomeFeedContent({ searchParams }: { searchParams: Promise<{ loai?: string }> }) {
  const { supabase, userId, profile } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  const next = nextStepFor(profile);
  if (next !== "/trang-chu") redirect(next);

  const { loai } = await searchParams;
  const mood = activeMood(profile);
  // Số người đang chờ chủ ruộng chọn trên các tin còn mở
  let waiting = 0;
  if (profile!.role === "farmer") {
    const { count } = await supabase
      .from("applications")
      .select("id, jobs!inner(owner_id, status)", { count: "exact", head: true })
      .eq("jobs.owner_id", userId)
      .eq("jobs.status", "open")
      .eq("status", "pending");
    waiting = count ?? 0;
  }
  const { count: unread } = await supabase
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .is("read_at", null);
  const skill = SKILLS.some((s) => s.value === loai) ? loai! : null;

  return (
    <div className="flex flex-1 flex-col gap-6 pt-4">
      <header className="flex items-center justify-between">
        <div>
          <p className="text-stone-600">Xin chào</p>
          <h1 className="text-2xl font-bold">
            {profile!.full_name}
          </h1>
        </div>
        <div className="flex items-center gap-2">
        <Link href="/thong-bao" className="relative flex h-14 w-14 items-center justify-center rounded-full bg-white text-3xl shadow-sm" aria-label={unread ? `Thông báo, ${unread} chưa đọc` : "Thông báo"}>
          <span aria-hidden>🔔</span>
          {!!unread && (
            <span className="absolute -right-1 -top-1 min-w-6 rounded-full bg-red-600 px-1.5 text-center text-sm font-bold text-white">{unread > 9 ? "9+" : unread}</span>
          )}
        </Link>
        <Link href="/ho-so" className="block h-16 w-16 shrink-0 overflow-hidden rounded-full border-4 border-white bg-green-100 shadow-md" aria-label="Hồ sơ">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/nhan-vat/avatar-nam.webp" alt="" className="h-full w-full object-cover" />
        </Link>
        </div>
      </header>

      <PushToggle compact />

      {profile!.role === "farmer" ? (
        <section className="flex flex-col gap-3">
          <FarmerOverview supabase={supabase} userId={userId} mood={mood} lat={profile!.lat} lng={profile!.lng} />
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
            {waiting > 0 && <span className="ml-2 rounded-full bg-red-600 px-2.5 py-0.5 text-base text-white">🙋 {waiting} người chờ chọn</span>}
          </Link>
          <Link
            href="/so-tay"
            className="rounded-2xl bg-white px-5 py-4 text-center text-lg font-semibold shadow-sm"
          >
            🐛 Sâu bệnh, hỏi AI
          </Link>
          <Link
            href="/nguoi-lam"
            className="rounded-2xl bg-white px-5 py-4 text-center text-lg font-semibold shadow-sm"
          >
            🧑‍🌾 Tìm người làm gần tôi
          </Link>
          <Link
            href="/doi-dich-vu"
            className="rounded-2xl bg-white px-5 py-4 text-center text-lg font-semibold shadow-sm"
          >
            🚜 Tìm đội máy gần tôi
          </Link>
        </section>
      ) : (
        <section className="flex flex-col gap-4">
          {profile!.role === "worker" && <WorkerOverview supabase={supabase} me={profile as unknown as Worker} mood={mood} />}
          <JobFeed supabase={supabase} viewer={profile!} skill={skill} />
        </section>
      )}

      {profile!.is_admin && (
        <Link href="/quan-tri" className="text-center font-semibold text-green-800 underline">
          🛡️ Trang quản trị
        </Link>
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
