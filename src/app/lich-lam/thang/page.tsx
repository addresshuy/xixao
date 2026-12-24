import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AppNav } from "@/components/app-nav";
import { DayNotes } from "@/components/day-notes";
import { MonthGrid, shiftMonth } from "@/components/month-grid";
import { Loading } from "@/components/loading";
import { addDays, formatDateFull, todayVN } from "@/lib/constants";
import { byTime, checkDay } from "@/lib/gio";
import { inCalendar, loadWork } from "@/lib/lich";
import { loadBusy, loadSlots, workItem } from "@/lib/lich-ban";
import { lunarShort } from "@/lib/lunar";
import { getCurrentProfile } from "@/lib/supabase/server";
import { WorkCard } from "../work-card";

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;

/** Cả tháng: ngày dương to, ngày âm nhỏ bên dưới; rằm và mùng một màu đỏ; chạm ngày thấy việc ngày đó. */
async function Month({ searchParams }: { searchParams: Promise<{ thang?: string; ngay?: string }> }) {
  const { supabase, userId, profile } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  if (!profile) redirect("/trang-chu");
  const { thang, ngay } = await searchParams;
  const today = todayVN();
  const picked = ngay && /^\d{4}-\d{2}-\d{2}$/.test(ngay) ? ngay : null;
  const ym = thang && MONTH.test(thang) ? thang : (picked ?? today).slice(0, 7);
  const first = `${ym}-01`;
  const last = addDays(`${shiftMonth(ym, 1)}-01`, -1);
  const [all, busy, slots] = await Promise.all([loadWork(supabase, userId, first, last), loadBusy(supabase, userId, first, last), loadSlots(supabase, userId)]);
  const work = all.filter(inCalendar);
  const itemsOf = (d: string) => busy.filter((x) => x.date === d);
  const active = picked?.startsWith(ym) ? picked : today.startsWith(ym) ? today : null;
  const list = active ? work.filter((e) => e.date === active).sort((a, b) => byTime(workItem(a, slots), workItem(b, slots))) : [];

  return (
    <div className="flex flex-col gap-4 pt-4">
      <Link href="/lich-lam" className="back"><ArrowLeft aria-hidden className="h-6 w-6" /> Lịch làm</Link>
      <MonthGrid
        base="/lich-lam/thang"
        unit="việc"
        ym={ym}
        active={active}
        dayOf={(date) => {
          const jobs = work.filter((e) => e.date === date);
          return { count: jobs.length, booked: jobs.some((e) => e.state === "booked"), level: jobs.length ? checkDay(itemsOf(date))?.level : null };
        }}
      />
      <ul className="flex flex-wrap gap-x-5 gap-y-1 text-stone-700">
        <li className="flex items-center gap-2"><span aria-hidden className="h-5 w-5 rounded border border-brand bg-mint" /> Đã hẹn làm</li>
        <li className="flex items-center gap-2"><span aria-hidden className="h-5 w-5 rounded border border-amber-300 bg-amber-100" /> Đã gọi, chưa chốt</li>
        <li className="flex items-center gap-2"><span aria-hidden className="h-5 w-5 rounded border border-stone-300 bg-stone-200" /> Đã làm xong</li>
        <li className="flex items-center gap-2"><span aria-hidden className="flex h-5 w-5 items-center justify-center rounded-full bg-red-700 text-sm font-extrabold text-white">!</span> Trùng giờ</li>
        <li className="flex items-center gap-2"><span aria-hidden className="flex h-5 w-5 items-center justify-center rounded-full bg-amber-400 text-sm font-extrabold text-amber-950">!</span> Sát giờ</li>
        <li className="flex items-center gap-2"><b className="text-red-700">15</b> Rằm, mùng một</li>
      </ul>
      {active && (
        <section className="flex flex-col gap-3" aria-live="polite">
          <h2 className="text-xl font-bold">
            {formatDateFull(active)} <span className="font-semibold text-amber-900">({lunarShort(active)})</span>
          </h2>
          {list.length > 0 && active >= today && <DayNotes check={checkDay(itemsOf(active))} />}
          {list.length
            ? list.map((e) => {
                const slot = workItem(e, slots);
                return <WorkCard key={e.key} e={e} viewer={profile} slot={active >= today ? slot : undefined} busy={itemsOf(active).filter((x) => x.sure && x.ref !== slot.ref)} />;
              })
            : <p className="text-stone-600">{active < today ? "Ngày này bạn không có việc." : "Ngày này bạn đang rảnh."}</p>}
        </section>
      )}
    </div>
  );
}

export default function MonthPage({ searchParams }: PageProps<"/lich-lam/thang">) {
  return (
    <>
      <Suspense fallback={<Loading />}>
        <Month searchParams={searchParams as Promise<{ thang?: string; ngay?: string }>} />
      </Suspense>
      <AppNav />
    </>
  );
}
