import { contactPhone } from "@/lib/help";
import { ApplyButton } from "@/components/apply-button";
import { canApply, mineHrefFor } from "@/lib/xom";
import { ContactButtons } from "@/components/contact-buttons";
import { FilterChips } from "@/components/filter-chips";
import { JOB_COLUMNS, JobCard, type Job } from "@/components/job-card";
import { formatRating } from "@/lib/specialties";
import { SKILLS, todayVN } from "@/lib/constants";
import { formatDistance, rankByProximity, type Place } from "@/lib/geo";
import { activeMood } from "@/lib/moods";
import type { createClient } from "@/lib/supabase/server";

type Supabase = Awaited<ReturnType<typeof createClient>>;
type FeedJob = Job & {
  lat: number | null;
  lng: number | null;
  owner_id: string;
  owner: { full_name: string | null; phone: string | null; mood: string | null; mood_note: string | null; mood_at: string | null; rating_avg: number | null; rating_count: number | null } | null;
};

/** US-06, US-07: danh sách việc đang tìm người, gần nhất lên trước. */
export async function JobFeed({
  supabase,
  viewer,
  skill,
  basePath = "/trang-chu",
}: {
  supabase: Supabase;
  viewer: Place & { id: string; role?: string | null };
  skill: string | null;
  basePath?: string;
}) {
  let query = supabase
    .from("jobs")
    .select(
      `${JOB_COLUMNS}, owner_id, owner:profiles!jobs_owner_id_fkey(full_name, phone, mood, mood_note, mood_at, rating_avg, rating_count)`,
    )
    .eq("status", "open")
    .gte("work_date", todayVN())
    .neq("owner_id", viewer.id)
    .order("work_date", { ascending: true })
    .limit(200);
  if (skill) query = query.eq("job_type", skill);

  const { data, error } = await query;
  const jobs = (data ?? []) as unknown as FeedJob[];
  const ranked = rankByProximity(viewer, jobs);

  // Việc mình đã nhận: để hiện trạng thái trên tin, và nhắc trùng lịch với việc đã được chọn
  const { data: apps } = await supabase
    .from("applications")
    .select("job_id, status, job:jobs(work_date, owner:profiles!jobs_owner_id_fkey(full_name))")
    .eq("worker_id", viewer.id)
    .in("status", ["pending", "chosen"]);
  const mine = (apps ?? []) as unknown as { job_id: string; status: string; job: { work_date: string; owner: { full_name: string | null } | null } | null }[];
  const statusOf = (jobId: string) => mine.find((a) => a.job_id === jobId)?.status ?? null;
  const clashOn = (jobId: string, date: string) =>
    mine.find((a) => a.status === "chosen" && a.job_id !== jobId && a.job?.work_date === date)?.job?.owner?.full_name ?? null;

  return (
    <section className="flex flex-col gap-4">
      <FilterChips basePath={basePath} param="loai" active={skill} options={SKILLS} />
      {error && <p className="text-red-700">Chưa tải được danh sách việc. Bạn kéo xuống để thử lại.</p>}
      {ranked.length === 0 && !error && (
        <p className="rounded-3xl bg-stone-50 p-6 text-center text-stone-600">
          Chưa có việc nào{skill ? " loại này" : ""} quanh bạn. Bạn quay lại sau nhé.
        </p>
      )}
      {ranked.map(({ item: job, km, sameCommune }) => (
        <JobCard
          key={job.id}
          job={job}
          distance={formatDistance(km, sameCommune)}
          ownerName={job.owner?.full_name}
          ownerRating={formatRating(job.owner?.rating_avg, job.owner?.rating_count)}
          ownerMood={activeMood(job.owner)}
        >
          <ContactButtons toId={job.owner_id} phone={contactPhone(job.for_phone, job.owner?.phone)} jobId={job.id} />
          {canApply(viewer.role, job.pay_kind) && <ApplyButton jobId={job.id} status={statusOf(job.id)} clash={clashOn(job.id, job.work_date)} mineHref={mineHrefFor(viewer.role)} />}
        </JobCard>
      ))}
    </section>
  );
}
