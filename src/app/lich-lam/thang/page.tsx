import { ArrowLeft, ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AppNav } from "@/components/app-nav";
import { Loading } from "@/components/loading";
import { addDays, formatDateFull, todayVN } from "@/lib/constants";
import { inCalendar, loadWork } from "@/lib/lich";
import { lunarOf, lunarShort } from "@/lib/lunar";
import { getCurrentProfile } from "@/lib/supabase/server";
import { WorkCard } from "../work-card";

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
const shift = (ym: string, n: number) => {
  const d = new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5, 7) - 1 + n, 1));
  return d.toISOString().slice(0, 7);
};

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
  const last = addDays(`${shift(ym, 1)}-01`, -1);
  const total = Number(last.slice(8));
  // Thứ Hai đứng đầu tuần
  const lead = (new Date(`${first}T00:00:00Z`).getUTCDay() + 6) % 7;
  const work = (await loadWork(supabase, userId, first, last)).filter(inCalendar);
  const active = picked?.startsWith(ym) ? picked : today.startsWith(ym) ? today : null;
  const list = active ? work.filter((e) => e.date === active) : [];
  const a = lunarOf(first);
  const b = lunarOf(last);
  const name = (l: typeof a) => `tháng ${l.month === 1 ? "Giêng" : l.month === 12 ? "Chạp" : l.month}${l.leap ? " nhuận" : ""}`;

  return (
    <div className="flex flex-col gap-4 pt-4">
      <Link href="/lich-lam" className="back"><ArrowLeft aria-hidden className="h-6 w-6" /> Lịch làm</Link>
      <div className="flex items-center justify-between gap-2">
        <Link href={`/lich-lam/thang?thang=${shift(ym, -1)}`} aria-label="Tháng trước" className="btn-line w-14 shrink-0 px-0!"><ChevronLeft aria-hidden className="h-7 w-7" /></Link>
        <div className="text-center">
          <h1 className="text-2xl leading-tight font-extrabold text-brand">Tháng {Number(ym.slice(5))}, {ym.slice(0, 4)}</h1>
          <p className="font-semibold text-amber-900">Âm lịch: {name(a)}{a.month !== b.month || a.leap !== b.leap ? `, ${name(b)}` : ""}</p>
        </div>
        <Link href={`/lich-lam/thang?thang=${shift(ym, 1)}`} aria-label="Tháng sau" className="btn-line w-14 shrink-0 px-0!"><ChevronRight aria-hidden className="h-7 w-7" /></Link>
      </div>
      <div className="grid grid-cols-7 gap-1" data-testid="month">
        {["T2", "T3", "T4", "T5", "T6", "T7", "CN"].map((d) => (
          <span key={d} className="text-center text-sm font-bold text-stone-600">{d}</span>
        ))}
        {Array.from({ length: lead }, (_, i) => <span key={`x${i}`} />)}
        {Array.from({ length: total }, (_, i) => {
          const date = addDays(first, i);
          const l = lunarOf(date);
          const jobs = work.filter((e) => e.date === date);
          const booked = jobs.some((e) => e.state === "booked");
          const big = l.day === 1 || l.day === 15;
          const tone = !jobs.length ? "border-stone-200 bg-white" : !booked ? "border-amber-300 bg-amber-100" : date < today ? "border-stone-300 bg-stone-200" : "border-brand bg-mint";
          return (
            <Link
              key={date}
              href={`/lich-lam/thang?ngay=${date}`}
              scroll={false}
              aria-label={`${formatDateFull(date)}, ${lunarShort(date)}${jobs.length ? `, ${jobs.length} việc` : ""}`}
              aria-current={date === active ? "date" : undefined}
              className={`flex min-h-14 flex-col items-center justify-center rounded-xl border ${tone} ${date === active ? "ring-2 ring-brand-dark" : ""}`}
            >
              <b className={`text-lg leading-tight ${date === today ? "underline decoration-2 underline-offset-4" : ""}`}>{i + 1}</b>
              <span className={`text-xs leading-tight ${big ? "font-bold text-red-700" : "text-stone-600"}`}>{l.day === 1 || i === 0 ? `${l.day}/${l.month}` : l.day}</span>
            </Link>
          );
        })}
      </div>
      <ul className="flex flex-wrap gap-x-5 gap-y-1 text-stone-700">
        <li className="flex items-center gap-2"><span aria-hidden className="h-5 w-5 rounded border border-brand bg-mint" /> Đã hẹn làm</li>
        <li className="flex items-center gap-2"><span aria-hidden className="h-5 w-5 rounded border border-amber-300 bg-amber-100" /> Đã gọi, chưa chốt</li>
        <li className="flex items-center gap-2"><span aria-hidden className="h-5 w-5 rounded border border-stone-300 bg-stone-200" /> Đã làm xong</li>
        <li className="flex items-center gap-2"><b className="text-red-700">15</b> Rằm, mùng một</li>
      </ul>
      {active && (
        <section className="flex flex-col gap-3" aria-live="polite">
          <h2 className="text-xl font-bold">
            {formatDateFull(active)} <span className="font-semibold text-amber-900">({lunarShort(active)})</span>
          </h2>
          {list.length ? list.map((e) => <WorkCard key={e.key} e={e} viewer={profile} />) : <p className="text-stone-600">Ngày này bạn không có việc.</p>}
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
