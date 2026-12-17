import { contactPhone } from "@/lib/help";
import { AppNav } from "@/components/app-nav";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ContactButtons } from "@/components/contact-buttons";
import { JobCard, type Job } from "@/components/job-card";
import { Loading } from "@/components/loading";
import { todayVN } from "@/lib/constants";
import { getCurrentProfile } from "@/lib/supabase/server";
import { withdrawJob } from "./actions";

type MyApp = {
  status: string;
  job: (Job & { id: string; owner_id: string; owner: { full_name: string | null; phone: string | null } | null }) | null;
};

/** Một dòng trạng thái dễ hiểu cho từng việc đã nhận. */
function view(a: MyApp, today: string) {
  const j = a.job!;
  if (a.status === "chosen") {
    if (j.status === "done") return { order: 3, tone: "bg-stone-100 text-stone-800", text: "✅ Đã làm xong việc này" };
    return { order: 0, tone: "bg-green-100 text-green-900", text: j.work_date < today ? "🎉 Bạn được chọn (đã qua ngày làm)" : "🎉 Bạn được chọn! Nhớ tới đúng giờ nhé" };
  }
  if (a.status === "no_show") return { order: 4, tone: "bg-red-50 text-red-800", text: "❌ Chủ ruộng báo bạn không tới" };
  if (a.status === "withdrawn") return { order: 5, tone: "bg-stone-100 text-stone-600", text: "Bạn đã rút khỏi việc này" };
  if (j.status !== "open") return { order: 4, tone: "bg-stone-100 text-stone-600", text: "Tin này đã đủ người, lần sau nhé" };
  if (a.status === "later") return { order: 2, tone: "bg-sky-50 text-sky-900", text: "Chủ ruộng để sau, vẫn có thể được chọn" };
  return { order: 1, tone: "bg-amber-50 text-amber-900", text: "⏳ Đang chờ chủ ruộng chọn" };
}

async function MyApplicationsContent() {
  const { supabase, userId, profile } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  if (profile?.role !== "worker") redirect("/trang-chu");

  const { data } = await supabase
    .from("applications")
    .select(
      "status, job:jobs(id, owner_id, job_type, work_date, workers_needed, commune, district, lat, lng, wage_note, wage_amount, wage_unit, pay_kind, note, status, for_name, for_phone, owner:profiles!jobs_owner_id_fkey(full_name, phone))",
    )
    .eq("worker_id", userId)
    .order("updated_at", { ascending: false })
    .limit(50);
  const today = todayVN();
  const apps = ((data ?? []) as unknown as MyApp[])
    .filter((a) => a.job)
    .map((a) => ({ a, v: view(a, today) }))
    .sort((x, y) => x.v.order - y.v.order);

  return (
    <div className="flex flex-col gap-5 pt-4">
      <div>
        <Link href="/cua-toi" className="back text-green-800 underline">← Việc của tôi</Link>
        <h1 className="mt-2 text-3xl font-bold text-green-800">Việc tôi nhận</h1>
        <p className="mt-1 text-stone-600">Bấm 🙋 Tôi nhận việc này trên tin việc, chủ ruộng chọn ai thì hiện ở đây.</p>
      </div>
      {apps.length === 0 && (
        <p className="rounded-2xl bg-white p-6 text-center text-stone-600">
          Bạn chưa nhận việc nào. <Link href="/cua-toi" className="text-green-800 underline">Xem việc gần bạn</Link>
        </p>
      )}
      {apps.map(({ a, v }) => {
        const j = a.job!;
        const active = ["pending", "chosen", "later"].includes(a.status) && j.status !== "done" && j.work_date >= today;
        return (
          <div key={j.id} className="flex flex-col gap-2">
            <p className={`rounded-2xl px-4 py-3 text-lg font-bold ${v.tone}`}>{v.text}</p>
            <JobCard job={j} ownerName={j.owner?.full_name}>
              {a.status === "chosen" && j.status !== "done" && <ContactButtons toId={j.owner_id} phone={contactPhone(j.for_phone, j.owner?.phone)} jobId={j.id} />}
              {active && (
                <form action={withdrawJob} className="w-full">
                  <input type="hidden" name="job_id" value={j.id} />
                  <button className="w-full py-2 text-stone-600 underline">
                    {a.status === "chosen" ? "Không đi được nữa (báo chủ ruộng tìm người khác)" : "Rút, không nhận việc này nữa"}
                  </button>
                </form>
              )}
            </JobCard>
          </div>
        );
      })}
    </div>
  );
}

export default function MyApplicationsPage() {
  return (
    <>
      <Suspense fallback={<Loading />}>
        <MyApplicationsContent />
      </Suspense>
      <AppNav />
    </>
  );
}
