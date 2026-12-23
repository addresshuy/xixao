import { Ico } from "@/components/ico";
import { AppNav } from "@/components/app-nav";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Loading } from "@/components/loading";
import { JOB_COLUMNS, JobCard, type Job } from "@/components/job-card";
import { getCurrentProfile } from "@/lib/supabase/server";
import { setJobStatus } from "./actions";
import { WORKER_COLUMNS, type Worker } from "@/components/worker-card";
import { todayVN } from "@/lib/constants";
import { Candidates, sortCandidates, type Candidate } from "./candidates";

function StatusButton({ id, status, label, primary }: { id: string; status: string; label: string; primary?: boolean }) {
  return (
    <form action={setJobStatus} className="flex-1">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="status" value={status} />
      <button
        className={primary ? "btn-primary" : "btn-soft w-full"}
      >
        {label}
      </button>
    </form>
  );
}

async function MyJobsContent({ searchParams }: { searchParams: Promise<{ moi?: string; tin?: string; goi?: string }> }) {
  const { supabase, userId, profile } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  if (profile?.role !== "farmer") {
    // Người làm / thương lái đăng việc giùm cô chú vẫn vào đây để chọn người
    const { count } = await supabase.from("jobs").select("id", { count: "exact", head: true }).eq("owner_id", userId).not("for_person", "is", null);
    if (!count) redirect("/trang-chu");
  }
  const { moi, tin, goi } = await searchParams;
  // ?tin=<id>: chỉ hiện 1 tin (mở từ trang chủ hoặc thông báo)
  // &goi=<id>: mở từ thông báo "Có người gọi bạn", đưa người đó lên đầu
  const one = tin && /^[0-9a-f-]{36}$/.test(tin) ? tin : null;

  let jobQuery = supabase
    .from("jobs")
    .select(JOB_COLUMNS)
    .eq("owner_id", userId)
    .neq("status", "hidden")
    .order("work_date", { ascending: false })
    .limit(50);
  if (one) jobQuery = jobQuery.eq("id", one);
  const { data: jobs } = await jobQuery;

  // Ai muốn làm: người bấm nhận + người chỉ gọi / nhắn về tin
  const ids = (jobs ?? []).map((j) => j.id);
  const [{ data: appRows }, { data: callRows }, { data: myRatings }] = ids.length
    ? await Promise.all([
        supabase.from("applications").select(`job_id, status, worker_booked_at, created_at, w:profiles!applications_worker_id_fkey(${WORKER_COLUMNS})`).in("job_id", ids),
        supabase
          .from("contacts")
          .select(`job_id, from_id, channel, created_at, w:profiles!contacts_from_id_fkey(${WORKER_COLUMNS}, role)`)
          .in("job_id", ids)
          .eq("to_id", userId)
          .order("created_at", { ascending: false }),
        supabase.from("ratings").select("job_id, to_id, stars").eq("from_id", userId).in("job_id", ids),
      ])
    : [{ data: [] }, { data: [] }, { data: [] }];
  const today = todayVN();
  const candidatesOf = (jobId: string): Candidate[] => {
    const map = new Map<string, Candidate>();
    for (const a of (appRows ?? []) as unknown as { job_id: string; status: string; worker_booked_at: string | null; created_at: string; w: Worker }[]) {
      if (a.job_id !== jobId || !a.w) continue;
      map.set(a.w.id, { worker: a.w, status: a.status, booked: !!a.worker_booked_at, calledAt: a.created_at, channel: null, stars: null });
    }
    for (const c of (callRows ?? []) as unknown as { job_id: string; channel: string; created_at: string; w: (Worker & { role: string }) | null }[]) {
      if (c.job_id !== jobId || !c.w || c.w.role !== "worker") continue;
      const cur = map.get(c.w.id);
      // Danh sách đã xếp mới gọi lên trước: lấy lượt gần nhất
      if (cur) {
        if (!cur.channel) Object.assign(cur, { calledAt: c.created_at, channel: c.channel });
      } else map.set(c.w.id, { worker: c.w, status: null, booked: false, calledAt: c.created_at, channel: c.channel, stars: null });
    }
    for (const r of myRatings ?? []) if (r.job_id === jobId && map.has(r.to_id)) map.get(r.to_id)!.stars = r.stars;
    return sortCandidates([...map.values()], goi);
  };

  // Tin đang tìm người / đã đủ người: ngày làm gần nhất lên trước. Việc đã xong, hết hạn: gọn lại ở cuối.
  const all = (jobs ?? []) as Job[];
  const active = all.filter((j) => j.status === "open" || j.status === "filled").sort((a, b) => a.work_date.localeCompare(b.work_date));
  const past = all.filter((j) => j.status !== "open" && j.status !== "filled");
  const card = (job: Job) => (
    <JobCard key={job.id} job={job} full>
      <Candidates job={job} list={candidatesOf(job.id)} today={today} caller={one ? goi : undefined} />
      {job.status === "open" && <StatusButton id={job.id} status="filled" label="Đủ người rồi" />}
      {job.status === "filled" && (
        <>
          <StatusButton id={job.id} status="done" label="Đã làm xong" primary />
          <StatusButton id={job.id} status="open" label="Tìm thêm người" />
        </>
      )}
    </JobCard>
  );

  return (
    <div className="flex flex-col gap-5 pt-4">
      <div>
        {one ? (
          <Link href="/viec-cua-toi" className="back"><Ico e="←" /> Tất cả việc tôi đăng</Link>
        ) : (
          <Link href="/cua-toi" className="back"><Ico e="←" /> Ruộng của tôi</Link>
        )}
        <h1 className="mt-2 text-3xl font-extrabold text-brand">{one ? "Ai đã gọi bạn" : "Việc tôi đã đăng"}</h1>
      </div>

      {moi && (
        <p className="rounded-2xl bg-mint p-4 font-semibold text-brand-dark">
          <Ico e="✅" /> Đã đăng. Người làm gần bạn thấy tin này rồi. Ai gọi thì app báo tên và số cho bạn.
        </p>
      )}

      {!one && <Link href="/dang-viec" className="btn-primary">Tìm thêm người làm</Link>}

      {(jobs as Job[] | null)?.length ? (
        <>
          {active.map(card)}
          {!one && active.length === 0 && <p className="rounded-2xl bg-stone-50 p-4 text-center text-stone-600">Không có tin nào đang tìm người.</p>}
          {past.length > 0 &&
            (one ? (
              past.map(card)
            ) : (
              <details className="group rounded-2xl bg-stone-50 p-3" data-testid="past-jobs">
                <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 px-1 text-lg font-bold text-stone-700">
                  <span><Ico e="✅" /> Việc đã xong, hết hạn ({past.length})</span>
                  <span className="text-brand group-open:hidden">Xem ›</span>
                  <span className="hidden text-brand group-open:inline">Thu gọn</span>
                </summary>
                <p className="px-1 pb-2 text-stone-600">Mở ra để chấm sao hoặc báo người không tới.</p>
                <div className="flex flex-col gap-5">{past.map(card)}</div>
              </details>
            ))}
        </>
      ) : (
        <p className="text-center text-stone-600">Bạn chưa đăng việc nào.</p>
      )}
    </div>
  );
}

export default function MyJobsPage({ searchParams }: PageProps<"/viec-cua-toi">) {
  return (
    <>
      <Suspense fallback={<Loading />}>
        <MyJobsContent searchParams={searchParams as Promise<{ moi?: string; tin?: string; goi?: string }>} />
      </Suspense>
      <AppNav />
    </>
  );
}
