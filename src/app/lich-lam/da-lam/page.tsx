import { ArrowLeft, Plus } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AppNav } from "@/components/app-nav";
import { Ico } from "@/components/ico";
import { Loading } from "@/components/loading";
import { addDays, dayMonth, todayVN, weekdayVN } from "@/lib/constants";
import { countable, isDone, loadWork, type WorkEntry } from "@/lib/lich";
import { lunarShort } from "@/lib/lunar";
import { formatVND } from "@/lib/money";
import { getCurrentProfile } from "@/lib/supabase/server";
import { formatWage } from "@/lib/wage";
import { markPaid } from "../actions";

const sum = (l: WorkEntry[]) => l.filter(countable).reduce((s, e) => s + e.amount!, 0);

/** Việc đã làm trong tuần này hoặc tháng này: mấy ngày, được bao nhiêu, ai chưa trả tiền. */
async function Done({ searchParams }: { searchParams: Promise<{ xem?: string }> }) {
  const { supabase, userId } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  const { xem } = await searchParams;
  const month = xem !== "tuan";
  const today = todayVN();
  const dow = (new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7;
  const from = month ? `${today.slice(0, 7)}-01` : addDays(today, -dow);
  const all = (await loadWork(supabase, userId, addDays(today, -90), today)).filter((e) => isDone(e, today)).reverse();
  const list = all.filter((e) => e.date >= from);
  // Tháng trước còn ai chưa trả thì vẫn nhắc
  const owed = all.filter((e) => e.date < from && !e.paid && !e.swap && e.amount != null);
  const days = new Set(list.map((e) => e.date)).size;
  const unpaid = sum(list.filter((e) => !e.paid));

  return (
    <div className="flex flex-col gap-4 pt-4">
      <Link href="/lich-lam" className="back"><ArrowLeft aria-hidden className="h-6 w-6" /> Lịch làm</Link>
      <h1 className="text-3xl font-extrabold text-brand">Việc đã làm</h1>
      <nav aria-label="Xem theo" className="grid grid-cols-2 gap-2">
        {[
          { on: !month, href: "/lich-lam/da-lam?xem=tuan", label: "Tuần này" },
          { on: month, href: "/lich-lam/da-lam", label: "Tháng này" },
        ].map((t) => (
          <Link key={t.label} href={t.href} aria-current={t.on ? "true" : undefined} className={t.on ? "btn-primary" : "btn-line"}>{t.label}</Link>
        ))}
      </nav>
      <section className="rounded-3xl bg-mint p-4 text-brand-dark" data-testid="done-total">
        <p className="font-semibold">{month ? "Tháng này" : "Tuần này"} làm {days} ngày</p>
        <p className="text-3xl font-extrabold">{formatVND(sum(list))}</p>
        {unpaid > 0 && <p className="font-semibold text-red-800">Còn {formatVND(unpaid)} chưa được trả</p>}
      </section>
      {list.length === 0 && <p>Chưa có việc nào. Việc đã hẹn, qua ngày làm là app tự chuyển vào đây.</p>}
      {list.map((e) => <DoneCard key={e.key} e={e} />)}
      {owed.length > 0 && (
        <>
          <h2 className="text-xl font-bold">Lúc trước, chưa ghi đã trả tiền</h2>
          {owed.map((e) => <DoneCard key={e.key} e={e} />)}
        </>
      )}
      <Link href={`/lich-lam/ghi?ngay=${today}`} className="btn-line"><Plus aria-hidden className="h-6 w-6" /> Ghi việc hẹn ngoài app</Link>
    </div>
  );
}

function DoneCard({ e }: { e: WorkEntry }) {
  const wage = formatWage(e.amount, e.unit);
  return (
    <article className="card flex flex-col gap-2" data-testid="done-card">
      <p className="font-semibold text-stone-600">{weekdayVN(e.date)} {dayMonth(e.date)} ({lunarShort(e.date)})</p>
      <h3 className="flex items-start gap-2 text-lg leading-tight font-bold"><span className="text-brand"><Ico e={e.icon} /></span> {e.title}</h3>
      {e.who && <p>Làm cho {e.who}</p>}
      <p className="text-xl font-extrabold text-brand-dark">{e.swap ? "Đổi công" : wage ? <>{wage.amount} {e.kind === "app" && <span className="text-base font-semibold text-stone-600">{wage.unit}</span>}</> : "Tiền công thoả thuận"}</p>
      {!e.swap && (
        <form action={markPaid} className="flex flex-wrap items-center justify-between gap-2">
          <input type="hidden" name="id" value={e.id} />
          <input type="hidden" name="kind" value={e.kind} />
          <input type="hidden" name="paid" value={e.paid ? "0" : "1"} />
          <span className={`rounded-xl px-3 py-1 font-bold ${e.paid ? "bg-mint text-brand-dark" : "bg-red-50 text-red-800"}`}>{e.paid ? "Đã trả tiền" : "Chưa trả tiền"}</span>
          <button className={e.paid ? "min-h-11 px-2 text-stone-600 underline" : "btn-soft"}>{e.paid ? "Sửa lại" : "Đã nhận tiền"}</button>
        </form>
      )}
    </article>
  );
}

export default function DonePage({ searchParams }: PageProps<"/lich-lam/da-lam">) {
  return (
    <>
      <Suspense fallback={<Loading />}>
        <Done searchParams={searchParams as Promise<{ xem?: string }>} />
      </Suspense>
      <AppNav />
    </>
  );
}
