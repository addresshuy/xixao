import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Loading } from "@/components/loading";
import { JobCard, type Job } from "@/components/job-card";
import { getCurrentProfile } from "@/lib/supabase/server";
import { setJobStatus } from "./actions";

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
