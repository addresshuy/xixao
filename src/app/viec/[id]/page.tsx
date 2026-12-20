import { contactPhone } from "@/lib/help";
import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { AppNav } from "@/components/app-nav";
import { ApplyButton } from "@/components/apply-button";
import { ContactButtons } from "@/components/contact-buttons";
import { JOB_COLUMNS, JobCard, type Job } from "@/components/job-card";
import { Loading } from "@/components/loading";
import { ReportButton } from "@/components/report-button";
import { formatDistance, rankByProximity } from "@/lib/geo";
import { activeMood } from "@/lib/moods";
import { formatRating } from "@/lib/specialties";
import { getCurrentProfile } from "@/lib/supabase/server";
import { canApply, mineHrefFor } from "@/lib/xom";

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

/** Trang chi tiết một tin việc: đủ thông tin, gọi / Zalo, nhận việc, báo cáo. */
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
    .select("status")
    .eq("job_id", job.id)
    .eq("worker_id", userId)
    .maybeSingle();
  const [ranked] = profile ? rankByProximity(profile, [{ ...job, lat: job.lat ?? null, lng: job.lng ?? null }]) : [];
  const distance = ranked ? formatDistance(ranked.km, ranked.sameCommune) : null;

  return (
    <div className="flex flex-col gap-5">
      <Link href="/trang-chu" className="text-brand underline">
        ← Danh sách việc
      </Link>
      <JobCard
        job={job}
        full
        main
        distance={distance}
        ownerName={job.owner?.full_name}
        ownerRating={formatRating(job.owner?.rating_avg, job.owner?.rating_count)}
        ownerMood={activeMood(job.owner)}
      >
        {job.status === "open" && canApply(profile?.role, job.pay_kind) && (
          <div className="flex w-full">
            <ApplyButton jobId={job.id} status={app?.status ?? null} clash={null} mineHref={mineHrefFor(profile?.role)} />
          </div>
        )}
        <ContactButtons toId={job.owner_id} phone={contactPhone(job.for_phone, job.owner?.phone)} jobId={job.id} zalo />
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
