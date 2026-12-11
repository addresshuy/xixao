import { ContactButtons } from "@/components/contact-buttons";
import { FilterChips } from "@/components/filter-chips";
import { JobCard, type Job } from "@/components/job-card";
import { SKILLS, todayVN } from "@/lib/constants";
import { formatDistance, rankByProximity, type Place } from "@/lib/geo";
import { activeMood } from "@/lib/moods";
import type { createClient } from "@/lib/supabase/server";

type Supabase = Awaited<ReturnType<typeof createClient>>;
type FeedJob = Job & {
  lat: number | null;
  lng: number | null;
  owner_id: string;
  owner: { full_name: string | null; phone: string | null; mood: string | null; mood_note: string | null; mood_at: string | null } | null;
};

/** US-06, US-07: danh sách việc đang tìm người, gần nhất lên trước. */
export async function JobFeed({
  supabase,
  viewer,
  skill,
}: {
  supabase: Supabase;
  viewer: Place & { id: string };
  skill: string | null;
}) {
  let query = supabase
    .from("jobs")
    .select(
      "id, owner_id, job_type, work_date, workers_needed, commune, district, lat, lng, wage_note, note, status, owner:profiles!jobs_owner_id_fkey(full_name, phone, mood, mood_note, mood_at)",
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

  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-xl font-bold">Việc đang cần người</h2>
      <FilterChips basePath="/trang-chu" param="loai" active={skill} options={SKILLS} />
      {error && <p className="text-red-700">Chưa tải được danh sách việc. Bạn kéo xuống để thử lại.</p>}
      {ranked.length === 0 && !error && (
        <p className="rounded-2xl bg-white p-6 text-center text-stone-600">
          Chưa có việc nào{skill ? " loại này" : ""} quanh bạn. Bạn quay lại sau nhé.
        </p>
      )}
      {ranked.map(({ item: job, km, sameCommune }) => (
        <JobCard
          key={job.id}
          job={job}
          distance={formatDistance(km, sameCommune)}
          ownerName={job.owner?.full_name}
          ownerMood={activeMood(job.owner)}
        >
          <ContactButtons toId={job.owner_id} phone={job.owner?.phone ?? null} jobId={job.id} />
        </JobCard>
      ))}
    </section>
  );
}
