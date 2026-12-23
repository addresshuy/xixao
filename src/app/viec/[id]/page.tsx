import { Ico } from "@/components/ico";
import { contactPhone } from "@/lib/help";
import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AppNav } from "@/components/app-nav";
import { JobContact } from "@/components/job-contact";
import { JOB_COLUMNS, JobCard, type Job } from "@/components/job-card";
import { Loading } from "@/components/loading";
import { ReportButton } from "@/components/report-button";
import { formatDistance, rankByProximity } from "@/lib/geo";
import { activeMood } from "@/lib/moods";
import { formatRating } from "@/lib/specialties";
import { getCurrentProfile } from "@/lib/supabase/server";
import { loadSpots } from "@/lib/lich";
import { loadMyCalls } from "@/lib/lich-ban";

type DetailJob = Job & {
  owner_id: string;
  owner: {
    full_name: string | null;
    phone: string | null;
    mood: string | null;
    mood_note: string | null;
    mood_at: string | null;
    rating_avg: number | null;
    rating_count: number | null;
  } | null;
};

/** Trang chi tiết một tin việc: đủ thông tin, gọi / Zalo, báo tin xấu. */
async function JobDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { supabase, userId, profile } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");

  const { data } = await supabase
    .from("jobs")
    .select(`${JOB_COLUMNS}, owner_id, owner:profiles!jobs_owner_id_fkey(full_name, phone, mood, mood_note, mood_at, rating_avg, rating_count)`)
    .eq("id", id)
    .maybeSingle();
  const job = data as unknown as DetailJob | null;
  if (!job) notFound();
  // Chủ tin: vào trang chọn người của tin này
  if (job.owner_id === userId) redirect(`/viec-cua-toi?tin=${job.id}`);

  const { data: app } = await supabase
    .from("applications")
    .select("status, worker_booked_at")
    .eq("job_id", job.id)
    .eq("worker_id", userId)
    .maybeSingle();
  const [spots, calls] = await Promise.all([loadSpots(supabase, [job.id]), loadMyCalls(supabase, userId)]);
  const [ranked] = profile ? rankByProximity(profile, [{ ...job, lat: job.lat ?? null, lng: job.lng ?? null }]) : [];
  const distance = ranked ? formatDistance(ranked.km, ranked.sameCommune) : null;

  return (
    <div className="flex flex-col gap-5">
      <Link href="/trang-chu" className="back">
        <Ico e="←" /> Tin quanh xóm
      </Link>
      <JobCard
        job={job}
        full
        main
        distance={distance}
        ownerName={job.owner?.full_name}
        ownerRating={formatRating(job.owner?.rating_avg, job.owner?.rating_count)}
        ownerMood={activeMood(job.owner)}
        spotsLeft={spots.get(job.id)}
      >
        <JobContact
          jobId={job.id}
          toId={job.owner_id}
          phone={contactPhone(job.for_phone, job.owner?.phone)}
          ownerName={job.for_name ?? job.owner?.full_name}
          mine={app ? { status: app.status, booked: !!app.worker_booked_at } : null}
          clash={calls.clash(job)}
          note
        />
      </JobCard>
      <ReportButton jobId={job.id} profileId={job.owner_id} what="tin này" />
    </div>
  );
}

export default function JobPage({ params }: PageProps<"/viec/[id]">) {
  return (
    <>
      <Suspense fallback={<Loading />}>
        <JobDetail params={params} />
      </Suspense>
      <AppNav />
    </>
  );
}
