import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AppNav } from "@/components/app-nav";
import { ContactButtons } from "@/components/contact-buttons";
import { AnswerButtons } from "@/components/job-contact";
import { Loading } from "@/components/loading";
import { addDays, dayMonth, formatDateVN, todayVN, weekdayVN } from "@/lib/constants";
import { loadWork } from "@/lib/lich";
import { getCurrentProfile } from "@/lib/supabase/server";
import { StateTag } from "../work-card";

const vnDay = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(new Date(iso));

/** Những người đã gọi: mới gọi lên trước, xếp theo ngày gọi. */
async function Called() {
  const { supabase, userId } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  const today = todayVN();
  const list = (await loadWork(supabase, userId, addDays(today, -60), addDays(today, 365)))
    .filter((e) => e.kind === "app")
    .sort((a, b) => b.calledAt.localeCompare(a.calledAt))
    .slice(0, 60);
  const days = [...new Set(list.map((e) => vnDay(e.calledAt)))];
  const dayName = (d: string) => (d === today ? "Hôm nay" : d === addDays(today, -1) ? "Hôm qua" : `${weekdayVN(d)} ${dayMonth(d)}`);
  return (
    <div className="flex flex-col gap-4 pt-4">
      <Link href="/lich-lam" className="back"><ArrowLeft aria-hidden className="h-6 w-6" /> Lịch làm</Link>
      <h1 className="text-3xl font-extrabold text-brand">Những người đã gọi</h1>
      {list.length === 0 && <p>Bạn chưa gọi ai. Bấm Gọi hay Zalo trên tin việc là app tự ghi lại ở đây.</p>}
      {days.map((d) => (
        <section key={d} className="flex flex-col gap-3">
          <h2 className="text-xl font-bold">{dayName(d)}</h2>
          {list
            .filter((e) => vnDay(e.calledAt) === d)
            .map((e) => (
              <article key={e.key} className="card flex flex-col gap-2" data-testid="called-card">
                <StateTag e={e} />
                <h3 className="text-lg leading-tight font-bold">
                  <Link href={`/viec/${e.id}`}>{e.who ?? "Bên thuê"}</Link>
                </h3>
                <p>
                  {e.title}, làm {formatDateVN(e.date).toLowerCase()}
                </p>
                {e.toId && e.date >= today && e.state !== "full" && <ContactButtons toId={e.toId} phone={e.phone} jobId={e.id} again />}
                {e.state === "open" && e.date >= today && <AnswerButtons jobId={e.id} />}
              </article>
            ))}
        </section>
      ))}
    </div>
  );
}

export default function CalledPage() {
  return (
    <>
      <Suspense fallback={<Loading />}>
        <Called />
      </Suspense>
      <AppNav />
    </>
  );
}
