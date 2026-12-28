import { CalendarDays, ChevronRight, CircleCheck, Phone, Plus, Search, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AppNav } from "@/components/app-nav";
import { DayNotes } from "@/components/day-notes";
import { JOB_COLUMNS, JobCard, type Job } from "@/components/job-card";
import { JobContact } from "@/components/job-contact";
import { MyHauls } from "@/components/my-hauls";
import { Loading } from "@/components/loading";
import { formatDateFull, formatDateVN, nextStepFor, todayVN } from "@/lib/constants";
import { formatDistance, rankByProximity } from "@/lib/geo";
import { contactPhone } from "@/lib/help";
import { byTime, checkDay, slotText } from "@/lib/gio";
import { countable, inCalendar, isDone, loadSpots, loadWork } from "@/lib/lich";
import { loadBusy, loadMyCalls, loadSlots, workItem } from "@/lib/lich-ban";
import { lunarShort } from "@/lib/lunar";
import { formatMoneyShort } from "@/lib/money";
import { formatRating } from "@/lib/specialties";
import { getCurrentProfile } from "@/lib/supabase/server";
import { DayButtons } from "./day-buttons";
import { WorkCard } from "./work-card";

type OpenJob = Job & { owner_id: string; owner: { full_name: string | null; phone: string | null; rating_avg: number | null; rating_count: number | null } | null };

function MoreLink({ href, icon: Icon, title, sub }: { href: string; icon: LucideIcon; title: string; sub?: string }) {
  return (
    <li className="border-b border-stone-200 last:border-0">
      <Link href={href} className="flex min-h-16 items-center gap-3 py-2">
        <Icon aria-hidden className="h-7 w-7 shrink-0 text-brand" />
        <span className="min-w-0 flex-1">
          <b className="block text-lg leading-tight">{title}</b>
          {sub && <span className="text-stone-600">{sub}</span>}
        </span>
        <ChevronRight aria-hidden className="h-6 w-6 shrink-0 text-stone-500" />
      </Link>
    </li>
  );
}

/** Lịch làm: chọn ngày mai / mốt / bữa kia, thấy việc đã gọi của ngày đó; ngày trống thì gợi ý việc đang cần người. */
async function Calendar({ searchParams }: { searchParams: Promise<{ ngay?: string }> }) {
  const { supabase, userId, profile } = await getCurrentProfile();
  if (!userId) redirect("/dang-nhap");
  const next = nextStepFor(profile);
  if (next !== "/trang-chu") redirect(next);
  const { ngay } = await searchParams;
  const today = todayVN();
  const monthStart = `${today.slice(0, 7)}-01`;
  const quick = [
    { label: "Ngày mai", date: todayVN(1) },
    { label: "Ngày mốt", date: todayVN(2) },
    { label: "Bữa kia", date: todayVN(3) },
  ];
  const day = ngay && /^\d{4}-\d{2}-\d{2}$/.test(ngay) && ngay >= today ? ngay : quick[0].date;
  const end = day > quick[2].date ? day : quick[2].date;
  const [all, busy, slots] = await Promise.all([loadWork(supabase, userId, monthStart, end), loadBusy(supabase, userId, today, end), loadSlots(supabase, userId)]);
  const live = all.filter(inCalendar);
  const of = (d: string) => live.filter((e) => e.date === d).sort((a, b) => byTime(workItem(a, slots), workItem(b, slots)));
  // Vừa đi làm vừa có chuyến chở thì coi chung một ngày
  const itemsOf = (d: string) => busy.filter((x) => x.date === d);
  const check = (d: string) => (of(d).length ? checkDay(itemsOf(d)) : null);
  const days = quick.map((q) => ({ ...q, count: of(q.date).length, level: check(q.date)?.level }));
  const list = of(day);
  const todayList = day === today ? [] : of(today).filter((e) => e.state === "booked");
  const label = quick.find((q) => q.date === day)?.label ?? formatDateVN(day);
  const done = all.filter((e) => isDone(e, today));
  const money = done.filter(countable).reduce((s, e) => s + e.amount!, 0);

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-3xl font-extrabold text-brand">Lịch làm của tôi</h1>
      <Suspense fallback={null}><MyHauls /></Suspense>
      <DayButtons days={days} active={day} />

      {todayList.length > 0 && (
        <section className="rounded-2xl bg-mint p-3 text-brand-dark" data-testid="today-work">
          <b className="text-lg">Hôm nay bạn đi làm</b>
          {todayList.map((e) => (
            <p key={e.key}>
              {slotText(workItem(e, slots)) && <b>{slotText(workItem(e, slots))}: </b>}
              {e.title}
              {e.who ? `, cho ${e.who}` : ""}
              {e.place ? `, ở ${e.place}` : ""}
            </p>
          ))}
          <Link href={`/lich-lam?ngay=${today}`} className="flex min-h-11 items-center font-semibold underline">Coi giờ, báo làm lâu hơn hay xong sớm</Link>
        </section>
      )}
      {todayList.length > 0 && <DayNotes check={check(today)} />}

      {!quick.some((q) => q.date === day) && (
        <p className="text-lg font-semibold">
          {formatDateFull(day)} ({lunarShort(day)})
        </p>
      )}
      {list.length > 0 ? (
        <>
          <h2 className="text-xl font-bold">Việc của bạn {label.toLowerCase()}</h2>
          <DayNotes check={check(day)} />
          {list.map((e) => {
            const slot = workItem(e, slots);
            return <WorkCard key={e.key} e={e} viewer={profile!} slot={slot} busy={itemsOf(day).filter((x) => x.sure && x.ref !== slot.ref)} />;
          })}
        </>
      ) : (
        <>
          <div className="rounded-3xl border border-dashed border-stone-300 p-4" data-testid="empty-day">
            <p className="text-lg font-bold">{label} bạn đang rảnh</p>
            <p className="text-stone-600">Dưới đây là việc của người khác đang cần. Bạn chưa hẹn việc nào.</p>
          </div>
          <Suggestions day={day} taken={new Set(all.filter((e) => e.kind === "app").map((e) => e.id))} />
        </>
      )}

      <Link href={`/lich-lam/ghi?ngay=${day}`} className="btn-line">
        <Plus aria-hidden className="h-6 w-6" /> Ghi việc hẹn ngoài app
      </Link>
      <ul className="card py-1!">
        <MoreLink href="/lich-lam/thang" icon={CalendarDays} title="Xem cả tháng" sub="Có ngày âm, rằm, mùng một" />
        <MoreLink href="/lich-lam/da-goi" icon={Phone} title="Những người đã gọi" />
        <MoreLink
          href="/lich-lam/da-lam"
          icon={CircleCheck}
          title="Việc đã làm"
          sub={done.length ? `Tháng này ${done.length} việc${money ? `, ${formatMoneyShort(money)}` : ""}` : "Tháng này chưa có"}
        />
      </ul>
    </div>
  );
}

/** Việc đang cần người đúng ngày đó, gần nhất lên trước; không có thì lấy việc trong 7 ngày tới. */
async function Suggestions({ day, taken }: { day: string; taken: Set<string> }) {
  const { supabase, userId, profile } = await getCurrentProfile();
  const today = todayVN();
  let q = supabase
    .from("jobs")
    .select(`${JOB_COLUMNS}, owner_id, owner:profiles!jobs_owner_id_fkey(full_name, phone, rating_avg, rating_count)`)
    .eq("status", "open")
    .gte("work_date", day < today ? today : day)
    .neq("owner_id", userId!)
    .order("work_date")
    .limit(200);
  // Chủ ruộng, đội máy chỉ đi đổi công trong ấp
  if (profile!.role !== "worker") q = q.neq("pay_kind", "tien");
  const [{ data }, calls] = await Promise.all([q, loadMyCalls(supabase, userId!)]);
  const near = rankByProximity(profile!, ((data ?? []) as unknown as OpenJob[]).filter((j) => !taken.has(j.id)).map((j) => ({ ...j, lat: j.lat ?? null, lng: j.lng ?? null }))).filter(
    (r) => r.km == null || r.km <= 30,
  );
  const spots = await loadSpots(supabase, near.map((r) => r.item.id));
  const open = near.filter((r) => (spots.get(r.item.id) ?? 1) > 0);
  const same = open.filter((r) => r.item.work_date === day).slice(0, 3);
  const shown = same.length ? same : open.sort((a, b) => a.item.work_date.localeCompare(b.item.work_date)).slice(0, 2);
  return (
    <section className="flex flex-col gap-4" aria-label="Việc đang cần người" data-testid="suggestions">
      {shown.length > 0 ? (
        <>
          <h2 className="text-xl font-bold">{same.length ? "Đang cần người, gọi thử" : "Hôm đó chưa ai cần, xem ngày khác"}</h2>
          {shown.map(({ item: j, km, sameCommune }) => (
            <JobCard
              key={j.id}
              job={j}
              distance={formatDistance(km, sameCommune)}
              ownerName={j.owner?.full_name}
              ownerRating={formatRating(j.owner?.rating_avg, j.owner?.rating_count)}
              spotsLeft={spots.get(j.id)}
            >
              <JobContact jobId={j.id} toId={j.owner_id} phone={contactPhone(j.for_phone, j.owner?.phone) ?? null} ownerName={j.for_name ?? j.owner?.full_name} clash={calls.clash(j)} />
            </JobCard>
          ))}
        </>
      ) : (
        <p>Quanh đây chưa có ai đang cần người. Có tin mới app báo bạn ngay.</p>
      )}
      <Link href="/cua-toi" className="btn-soft">
        <Search aria-hidden className="h-6 w-6" /> Xem thêm việc gần nhà
      </Link>
    </section>
  );
}

export default function CalendarPage({ searchParams }: PageProps<"/lich-lam">) {
  return (
    <>
      <Suspense fallback={<Loading />}>
        <Calendar searchParams={searchParams as Promise<{ ngay?: string }>} />
      </Suspense>
      <AppNav />
    </>
  );
}
