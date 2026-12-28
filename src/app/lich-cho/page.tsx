import { CalendarDays, ChevronRight, CircleCheck, Plus, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AppNav } from "@/components/app-nav";
import { DayNotes } from "@/components/day-notes";
import { MyHauls } from "@/components/my-hauls";
import { Loading } from "@/components/loading";
import { addDays, formatDateFull, formatDateVN, nextStepFor, todayVN } from "@/lib/constants";
import { byTime, checkDay } from "@/lib/gio";
import { loadBusy, loadSlots, tripItem } from "@/lib/lich-ban";
import { loadTrips, type TripEntry } from "@/lib/lich-cho";
import { lunarShort } from "@/lib/lunar";
import { getCurrentProfile } from "@/lib/supabase/server";
import { DayButtons } from "../lich-lam/day-buttons";
import { TripSuggestions } from "./trip-suggestions";
import { HaulCard } from "./haul-card";

function More({ href, icon: Icon, title, sub }: { href: string; icon: LucideIcon; title: string; sub?: string }) {
  return (
    <li className="border-b border-stone-200 last:border-0">
      <Link href={href} className="flex min-h-16 items-center gap-3 py-2">
        <Icon aria-hidden className="h-7 w-7 shrink-0 text-brand" />
        <span className="min-w-0 flex-1"><b className="block text-lg leading-tight">{title}</b>{sub && <span className="text-stone-600">{sub}</span>}</span>
        <ChevronRight aria-hidden className="h-6 w-6 shrink-0 text-stone-500" />
      </Link>
    </li>
  );
}

/** Lịch chở: ngày mai, mốt, bữa kia chở gì cho ai; ngày trống thì gợi ý chuyến đang cần xe. */
async function Calendar({ searchParams }: { searchParams: Promise<{ ngay?: string; ghi?: string }> }) {
  const { supabase, userId, profile } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  const next = nextStepFor(profile);
  if (next !== "/trang-chu") redirect(next);
  const { ngay, ghi } = await searchParams;
  const today = todayVN();
  const quick = [
    { label: "Ngày mai", date: todayVN(1) },
    { label: "Ngày mốt", date: todayVN(2) },
    { label: "Bữa kia", date: todayVN(3) },
  ];
  const day = ngay && /^\d{4}-\d{2}-\d{2}$/.test(ngay) && ngay >= today ? ngay : quick[0].date;
  const end = day > quick[2].date ? day : quick[2].date;
  const [all, busy, slots] = await Promise.all([loadTrips(supabase, userId, addDays(today, -30), end), loadBusy(supabase, userId, today, end), loadSlots(supabase, userId)]);
  const live = all.filter((e) => e.state !== "done").sort((a, b) => a.date.localeCompare(b.date) || byTime(tripItem(a, slots), tripItem(b, slots)));
  // Vừa chở hàng vừa đi làm thì coi chung một ngày
  const itemsOf = (d: string) => busy.filter((x) => x.date === d);
  const check = (d: string) => (live.some((e) => e.date === d) ? checkDay(itemsOf(d)) : null);
  const card = (e: TripEntry) => {
    const slot = tripItem(e, slots);
    return <HaulCard key={e.key} e={e} viewer={profile!} slot={slot} busy={itemsOf(e.date).filter((x) => x.sure && x.ref !== slot.ref)} />;
  };
  const list = live.filter((e) => e.date === day);
  // Hôm nay và chuyến cũ chưa bấm giao xong: đứng trên cùng để khỏi quên ghi tiền
  const now = day === today ? [] : live.filter((e) => e.date === today);
  const late = live.filter((e) => e.date < today && e.state === "booked");
  const label = quick.find((q) => q.date === day)?.label ?? formatDateVN(day);

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-3xl font-extrabold text-brand">Lịch chở của tôi</h1>
      <Suspense fallback={null}><MyHauls /></Suspense>
      {ghi && <p className="rounded-2xl bg-mint p-4 font-semibold text-brand-dark" role="status">Đã ghi. App đã báo chủ hàng bấm xác nhận.</p>}
      {late.length > 0 && (
        <section className="flex flex-col gap-3" data-testid="late-trips">
          <h2 className="text-xl font-bold">Giao xong chưa?</h2>
          {late.map((e) => <HaulCard key={e.key} e={e} viewer={profile!} showDate />)}
        </section>
      )}
      {now.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="text-xl font-bold">Hôm nay</h2>
          <DayNotes check={check(today)} />
          {now.map(card)}
        </section>
      )}
      <DayButtons base="/lich-cho" unit="chuyến" active={day} days={quick.map((q) => ({ ...q, count: live.filter((e) => e.date === q.date).length, level: check(q.date)?.level }))} />
      {!quick.some((q) => q.date === day) && <p className="text-lg font-semibold">{formatDateFull(day)} ({lunarShort(day)})</p>}
      {list.length > 0 ? (
        <>
          <h2 className="text-xl font-bold">Chuyến {label.toLowerCase()}</h2>
          <DayNotes check={check(day)} />
          {list.map(card)}
        </>
      ) : (
        <>
          <div className="rounded-3xl border border-dashed border-stone-300 p-4" data-testid="empty-day">
            <p className="text-lg font-bold">{label} bạn đang rảnh</p>
            <p className="text-stone-600">Dưới đây là hàng của người khác đang cần xe. Bạn chưa nhận chuyến nào.</p>
          </div>
          <TripSuggestions day={day} taken={new Set(all.filter((e) => e.kind === "app").map((e) => e.id))} />
        </>
      )}
      <Link href={`/lich-cho/ghi?ngay=${day}`} className="btn-line"><Plus aria-hidden className="h-6 w-6" /> Ghi chuyến nhận ngoài app</Link>
      <ul className="card py-1!">
        <More href="/lich-cho/thang" icon={CalendarDays} title="Xem cả tháng" sub="Có ngày âm, rằm, mùng một" />
        <More href="/lich-cho/thu-chi" icon={CircleCheck} title="Chuyến đã chở" sub="Tiền chở, ai chưa trả, lời bao nhiêu" />
      </ul>
    </div>
  );
}

export default function HaulCalendarPage({ searchParams }: PageProps<"/lich-cho">) {
  return (
    <>
      <Suspense fallback={<Loading />}>
        <Calendar searchParams={searchParams as Promise<{ ngay?: string; ghi?: string }>} />
      </Suspense>
      <AppNav />
    </>
  );
}
