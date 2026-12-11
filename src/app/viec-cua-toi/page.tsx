import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Loading } from "@/components/loading";
import { JobCard, type Job } from "@/components/job-card";
import { getCurrentProfile } from "@/lib/supabase/server";
import { setJobStatus } from "./actions";
import { rateWorker } from "./rate-actions";

type Caller = { job_id: string; from_id: string; who: { full_name: string | null } | null };

/** Chấm sao người đã gọi / nhắn về tin này. Chạm 1 ngôi sao là lưu. */
function RateRow({ jobId, toId, name, stars }: { jobId: string; toId: string; name: string; stars: number | null }) {
  return (
    <form action={rateWorker} className="rounded-xl bg-amber-50 p-3">
      <input type="hidden" name="job_id" value={jobId} />
      <input type="hidden" name="to_id" value={toId} />
      <p className="font-semibold">{name}</p>
      <div className="mt-1 flex gap-1" role="group" aria-label={`Chấm sao cho ${name}`}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            name="stars"
            value={n}
            aria-label={`${n} sao`}
            aria-pressed={stars === n}
            className={`h-12 w-12 rounded-xl text-3xl leading-none ${stars != null && n <= stars ? "" : "opacity-30 grayscale"}`}
          >
            ⭐
          </button>
        ))}
      </div>
      {stars != null && <p className="text-sm text-stone-600">Bạn đã chấm {stars} sao. Chạm lại để đổi.</p>}
    </form>
  );
}

function StatusButton({ id, status, label, primary }: { id: string; status: string; label: string; primary?: boolean }) {
  return (
    <form action={setJobStatus} className="flex-1">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="status" value={status} />
      <button
        className={`w-full rounded-xl px-3 py-3 font-semibold ${
          primary ? "bg-green-700 text-white" : "bg-stone-100 text-stone-800"
        }`}
      >
        {label}
      </button>
    </form>
  );
}

async function MyJobsContent({ searchParams }: { searchParams: Promise<{ moi?: string }> }) {
  const { supabase, userId, profile } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  if (profile?.role !== "farmer") redirect("/trang-chu");
  const { moi } = await searchParams;

  const { data: jobs } = await supabase
    .from("jobs")
    .select("id, job_type, work_date, workers_needed, commune, district, lat, lng, wage_note, note, status")
    .eq("owner_id", userId)
    .neq("status", "hidden")
    .order("work_date", { ascending: false })
    .limit(50);

  // Người đã gọi / nhắn về các tin đã có người hoặc đã xong, để chấm sao
  const rateable = (jobs ?? []).filter((j) => j.status !== "open").map((j) => j.id);
  const [{ data: callerRows }, { data: myRatings }] = rateable.length
    ? await Promise.all([
        supabase
          .from("contacts")
          .select("job_id, from_id, who:profiles!contacts_from_id_fkey(full_name)")
          .in("job_id", rateable)
          .eq("to_id", userId),
        supabase.from("ratings").select("job_id, to_id, stars").eq("from_id", userId).in("job_id", rateable),
      ])
    : [{ data: [] }, { data: [] }];
  const callersOf = (jobId: string) => {
    const seen = new Set<string>();
    return ((callerRows ?? []) as unknown as Caller[]).filter((c) => c.job_id === jobId && !seen.has(c.from_id) && seen.add(c.from_id));
  };
  const starsOf = (jobId: string, toId: string) =>
    (myRatings ?? []).find((r) => r.job_id === jobId && r.to_id === toId)?.stars ?? null;

  return (
    <div className="flex flex-col gap-5 pt-4">
      <div>
        <Link href="/trang-chu" className="text-green-800 underline">← Trang chủ</Link>
        <h1 className="mt-2 text-3xl font-bold text-green-800">Việc tôi đã đăng</h1>
      </div>

      {moi && (
        <p className="rounded-2xl bg-green-100 p-4 font-semibold text-green-900">
          ✅ Đã đăng việc. Người lao động gần bạn sẽ thấy tin này.
        </p>
      )}

      <Link href="/dang-viec" className="btn-primary text-center">+ Đăng việc mới</Link>

      {(jobs as Job[] | null)?.length ? (
        (jobs as Job[]).map((job) => (
          <JobCard key={job.id} job={job}>
            {job.status === "open" && (
              <StatusButton id={job.id} status="filled" label="✋ Đã đủ người" primary />
            )}
            {job.status === "filled" && (
              <>
                <StatusButton id={job.id} status="done" label="✅ Đã làm xong" primary />
                <StatusButton id={job.id} status="open" label="Tìm thêm người" />
              </>
            )}
            {job.status !== "open" && callersOf(job.id).length > 0 && (
              <div className="flex w-full flex-col gap-2">
                <p className="font-bold">⭐ Chấm sao người làm</p>
                {callersOf(job.id).map((c) => (
                  <RateRow key={c.from_id} jobId={job.id} toId={c.from_id} name={c.who?.full_name ?? "Người làm"} stars={starsOf(job.id, c.from_id)} />
                ))}
              </div>
            )}
          </JobCard>
        ))
      ) : (
        <p className="text-center text-stone-600">Bạn chưa đăng việc nào.</p>
      )}
    </div>
  );
}

export default function MyJobsPage({ searchParams }: PageProps<"/viec-cua-toi">) {
  return (
    <Suspense fallback={<Loading />}>
      <MyJobsContent searchParams={searchParams as Promise<{ moi?: string }>} />
    </Suspense>
  );
}
