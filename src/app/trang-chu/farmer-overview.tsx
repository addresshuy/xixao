import { Ico } from "@/components/ico";
import Link from "next/link";
import { jobTitle } from "@/lib/job-note";
import { TileSheet } from "@/components/tile-sheet";
import { artStage, cropArt, hasCropArt } from "@/lib/crop-art";
import { cropPhoto } from "@/lib/crop-photos";
import { WeatherTile } from "@/components/weather-card";
import { cropOf, daysBetween } from "@/lib/crops";
import { formatDateVN, SKILLS, todayVN } from "@/lib/constants";
import { sumCosts } from "@/lib/costs";
import { formatMoneyShort, plotValue } from "@/lib/money";
import { findWorkersHref, planOf, plotStage, PLOT_COLUMNS, relativeDay, upcomingTasks, type Plot } from "@/lib/plots";
import type { createClient } from "@/lib/supabase/server";
import { CheckButton } from "../ruong-cua-toi/[id]/task-list";

type Supabase = Awaited<ReturnType<typeof createClient>>;

/** Trang chủ chủ ruộng: cảnh nông trại, ô icon (thời tiết, thu, chi, lời...), việc cần làm. */
export async function FarmerOverview({
  supabase,
  userId,
  lat,
  lng,
}: {
  supabase: Supabase;
  userId: string;
  lat: number | null;
  lng: number | null;
}) {
  const { data } = await supabase
    .from("plots")
    .select(PLOT_COLUMNS)
    .eq("owner_id", userId)
    .eq("status", "growing")
    .order("harvest_date", { ascending: true });
  const plots = (data ?? []) as Plot[];
  const { data: costRows } = plots.length
    ? await supabase.from("plot_costs").select("plot_id, kind, amount").in("plot_id", plots.map((p) => p.id))
    : { data: [] };
  const costs = (costRows ?? []) as { plot_id: string; kind: string; amount: number }[];
  const today = todayVN();
  const tasks = upcomingTasks(plots, 14).slice(0, 5);
  const openJobs = <OpenJobs supabase={supabase} userId={userId} bannerIfEmpty />;

  // Hàng chip cuộn ngang: thời tiết, trạng thái, thu, chi, người làm, việc đã đăng, giá, sổ tay
  const navBar = (children: React.ReactNode) => (
    <nav aria-label="Thời tiết, trạng thái, thu chi" className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none]">
      {children}
      <Link href="/thu-chi" className="chip">
        <span className="chip-icon" aria-hidden><Ico e="📒" /></span>
        Sổ thu chi
      </Link>
      <Link href="/nguoi-lam" className="chip">
        <span className="chip-icon" aria-hidden><Ico e="👥" /></span>
        Người làm
      </Link>
      <Link href="/gia" className="chip">
        <span className="chip-icon" aria-hidden><Ico e="💹" /></span>
        Giá nông sản
      </Link>
      <Link href="/viec-cua-toi" className="chip">
        <span className="chip-icon" aria-hidden><Ico e="📋" /></span>
        Việc đã đăng
      </Link>
      <Link href="/so-tay" className="chip">
        <span className="chip-icon" aria-hidden><Ico e="📖" /></span>
        Sổ tay
      </Link>
    </nav>
  );

  if (plots.length === 0) {
    return (
      <>
        {navBar(
          <>
            <WeatherTile variant="chip" lat={lat} lng={lng} crops={[]} sprayDays={[]} />
            </>,
        )}
        {openJobs}
        <Link href="/ruong-cua-toi/them" className="rounded-3xl border-2 border-dashed border-brand bg-white p-5 text-center">
          <p className="text-lg font-bold text-brand"><Ico e="🌱" /> Thêm ruộng / vườn của bạn</p>
          <p className="mt-1 text-stone-600">App sẽ nhắc lịch bón phân, phun thuốc, thu hoạch và tìm người giúp bạn.</p>
        </Link>
      </>
    );
  }

  const priced = plots.filter((p) => plotValue(p) != null);
  const revenue = priced.reduce((s, p) => s + plotValue(p)!, 0);
  const spentAll = sumCosts(costs);
  const spentPriced = sumCosts(costs.filter((c) => priced.some((p) => p.id === c.plot_id))).cash;
  const profit = priced.length ? revenue - spentPriced : null;
  const costOf = (id: string) => sumCosts(costs.filter((c) => c.plot_id === id));

  const plotList = (render: (p: Plot) => React.ReactNode) => (
    <ul className="flex flex-col gap-2">
      {plots.map((p) => (
        <li key={p.id}>
          {render(p)}
        </li>
      ))}
    </ul>
  );
  const rowLink = (p: Plot, mo: string, right: React.ReactNode) => (
    <Link href={`/ruong-cua-toi/${p.id}?mo=${mo}`} className="flex min-h-14 items-center justify-between gap-2 rounded-2xl bg-white px-4 py-3 border border-stone-200">
      <span className="min-w-0 truncate text-lg">
        {cropOf(p).icon} {p.name}
      </span>
      <b className="shrink-0">{right}</b>
    </Link>
  );

  return (
    <section className="flex flex-col gap-4">
      {navBar(
        <>
          <WeatherTile
            variant="chip"
            lat={lat}
          lng={lng}
          crops={plots.map((p) => p.crop)}
          sprayDays={plots.flatMap((p) => planOf(p).filter((t) => !t.done && t.job === "phun_thuoc").map((t) => daysBetween(today, t.date)))}
        />
        <TileSheet variant="chip" icon="💰" label="Dự kiến thu" value={priced.length ? formatMoneyShort(revenue) : undefined} title="Tiền thu dự kiến mùa này">
          <p className="text-3xl font-bold text-amber-800">{formatMoneyShort(revenue)}</p>
          {plotList((p) => rowLink(p, "thu", plotValue(p) != null ? formatMoneyShort(plotValue(p)!) : <span className="text-amber-800">Nhập giá →</span>))}
          <section className="rounded-2xl bg-white p-4 text-lg">
            <p className="flex justify-between"><span><Ico e="💰" /> Thu dự kiến</span><b>{formatMoneyShort(revenue)}</b></p>
            <p className="flex justify-between"><span><Ico e="🧾" /> Tiền mặt đã chi</span><b>− {formatMoneyShort(spentPriced)}</b></p>
            <hr className="my-2" />
            <p className="flex justify-between text-2xl"><span>{profit != null && profit < 0 ? <><Ico e="📉" /> Lỗ</> : <><Ico e="📈" /> Lời</>}</span><b className={profit != null && profit < 0 ? "text-red-700" : "text-green-800"}>{profit != null ? formatMoneyShort(Math.abs(profit)) : "—"}</b></p>
            {priced.length < plots.length && <p className="mt-2 text-base text-stone-600">Chưa tính {plots.length - priced.length} thửa chưa nhập giá.</p>}
          </section>
        </TileSheet>
        <TileSheet variant="chip" icon="🧾" label="Chi" value={spentAll.all ? formatMoneyShort(spentAll.all) : undefined} title="Chi phí mùa này">
          <p className="text-3xl font-bold text-red-800">{formatMoneyShort(spentAll.all)}</p>
          {spentAll.family > 0 && <p className="text-stone-600">Tiền mặt {formatMoneyShort(spentAll.cash)}, công nhà {formatMoneyShort(spentAll.family)}</p>}
          <p className="text-stone-600">Chạm vào thửa để ghi khoản chi.</p>
          {plotList((p) => rowLink(p, "chi", formatMoneyShort(costOf(p.id).all)))}
        </TileSheet>
        </>,
      )}

      <section className="card">
        <h2 className="text-xl font-bold"><Ico e="📋" /> Việc cần làm</h2>
        <p className="text-stone-600">Chạm ô vuông khi làm xong, chạm <Ico e="👥" /> để thuê người.</p>
        {tasks.length === 0 ? (
          <p className="mt-3 text-lg"><Ico e="🎉" /> Không có việc gì trong 2 tuần tới.</p>
        ) : (
          <ul className="mt-3 flex flex-col gap-2">
            {tasks.map(({ plot, task }) => {
              const n = daysBetween(today, task.date);
              return (
                <li key={plot.id + task.key} className={`flex items-center gap-3 rounded-2xl bg-stone-50 p-3 ${n < 0 ? "border-l-8 border-red-500" : n <= 3 ? "border-l-8 border-amber-400" : ""}`}>
                  <CheckButton plotId={plot.id} t={{ key: task.key, title: task.title, done: false }} />
                  <Link href={`/ruong-cua-toi/${plot.id}`} className="min-w-0 flex-1">
                    <p className="text-lg font-semibold leading-tight">{task.title}</p>
                    <p className="text-stone-600">
                      {cropOf(plot).icon} {plot.name}, <span className={n < 0 ? "font-semibold text-red-700" : ""}>{relativeDay(task.date).toLowerCase()}</span>
                    </p>
                  </Link>
                  <Link href={findWorkersHref(plot, task)} aria-label={`Thuê người: ${task.title}`} className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-2xl">
                    <Ico e="👥" />
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <div className="flex items-baseline justify-between">
        <h2 className="text-xl font-bold">Ruộng của tôi</h2>
        <Link href="/ruong-cua-toi" className="font-semibold text-brand">Xem ruộng</Link>
      </div>
      <div className="grid grid-cols-2 gap-3">
        {plots.map((p) => {
          const crop = cropOf(p);
          const left = daysBetween(today, p.harvest_date);
          const todo = planOf(p).filter((t) => !t.done && daysBetween(today, t.date) <= 14);
          const late = todo.some((t) => daysBetween(today, t.date) < 0);
          return (
            <Link
              key={p.id}
              href={`/ruong-cua-toi/${p.id}`}
              aria-label={`${p.name}: ${left <= 0 ? "tới ngày thu" : `còn ${left} ngày thu`}, ${todo.length} việc cần làm`}
              className="flex flex-col gap-1 active:scale-95"
            >
              {cropPhoto(p, artStage(plotStage(p, today))) ? (
                <span className={`flex h-28 items-center justify-center rounded-3xl ${cropTone(p.crop)}`} aria-hidden>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={cropPhoto(p, artStage(plotStage(p, today)))!} alt="" className="h-24 w-24 object-contain" />
                </span>
              ) : hasCropArt(p.crop) ? (
                <span
                  className={`flex h-28 items-center justify-center rounded-3xl ${cropTone(p.crop)} [&>svg]:h-24 [&>svg]:w-24`}
                  aria-hidden
                  dangerouslySetInnerHTML={{ __html: cropArt(p.crop, artStage(plotStage(p, today)), crop.label) }}
                />
              ) : (
                <span className={`flex h-28 items-center justify-center rounded-3xl text-6xl leading-none ${cropTone(p.crop)}`} aria-hidden>
                  <Ico e={crop?.icon} />
                </span>
              )}
              <span className="mt-1 line-clamp-2 text-lg font-bold leading-tight">{p.name}</span>
              <span className="flex flex-wrap gap-1 text-sm font-semibold">
                <span className={`rounded-full px-2 py-0.5 ${left <= 0 ? "bg-red-100 text-red-900" : left <= 14 ? "bg-amber-100 text-amber-900" : "bg-mint text-brand-dark"}`}>
                  <Ico e="🧺" /> {left <= 0 ? "Thu ngay" : `${left} ngày`}
                </span>
                {todo.length > 0 && (
                  <span className={`rounded-full px-2 py-0.5 ${late ? "bg-red-100 text-red-900" : "bg-mint text-brand-dark"}`}><Ico e="📋" /> {todo.length} việc</span>
                )}
              </span>
            </Link>
          );
        })}
        <Link href="/ruong-cua-toi/them" className="flex h-28 flex-col items-center justify-center gap-1 rounded-3xl border-2 border-dashed border-brand text-center font-bold text-brand">
          <span className="text-3xl leading-none" aria-hidden>
            ＋
          </span>
          Thêm nông sản
        </Link>
      </div>

      {openJobs}

    </section>
  );
}

/** Màu nền ô nông sản theo loại cây. */
function cropTone(crop: string) {
  if (/lua|nep/.test(crop)) return "bg-amber-100";
  if (/bap|ngo/.test(crop)) return "bg-lime-100";
  if (/ot|ca_chua|dua_hau|thanh_long/.test(crop)) return "bg-orange-100";
  if (/xoai|sau_rieng|buoi|cam|chuoi/.test(crop)) return "bg-yellow-100";
  return "bg-mint";
}

/** Banner "Cần người làm?" có nhân vật nông dân, bấm là đăng việc. */
export function PostJobBanner() {
  return (
    <Link
      href="/dang-viec"
      className="relative flex min-h-48 flex-col items-start overflow-hidden rounded-3xl bg-[linear-gradient(160deg,#cfeefc_0_55%,#9fd77a_55%)] p-5 active:scale-[.98]"
    >
      <p className="max-w-[62%] text-2xl leading-tight font-extrabold text-stone-900">Cần người làm ruộng?</p>
      <p className="mt-1 mb-4 max-w-[58%] text-stone-700">Đăng tin 1 phút, người gần nhà thấy liền.</p>
      <span className="relative z-10 mt-auto rounded-2xl bg-brand px-5 py-3 text-lg font-bold text-white">Tìm người làm</span>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/nhan-vat/nong-dan-nam.webp" alt="" className="absolute right-3 -bottom-10 h-56" />
    </Link>
  );
}

/** Tin còn mở của chủ ruộng, kèm số người muốn làm, để vào chọn người. */
async function OpenJobs({ supabase, userId, bannerIfEmpty }: { supabase: Supabase; userId: string; bannerIfEmpty?: boolean }) {
  const { data } = await supabase
    .from("jobs")
    .select("id, job_type, work_date, workers_needed, note, applications(status)")
    .eq("owner_id", userId)
    .eq("status", "open")
    .order("work_date", { ascending: true })
    .limit(3);
  const jobs = (data ?? []) as unknown as { id: string; job_type: string; work_date: string; workers_needed: number; note: string | null; applications: { status: string }[] }[];
  // Chưa có tin nào đang tìm người thì mới hiện banner mời đăng việc
  if (!jobs.length) return bannerIfEmpty ? <PostJobBanner /> : null;
  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between">
        <h2 className="text-xl font-bold">Tin đang tìm người</h2>
        <Link href="/viec-cua-toi" className="font-semibold text-brand">Việc của tôi</Link>
      </div>
      {jobs.map((j) => {
        const pending = j.applications.filter((a) => a.status === "pending").length;
        const chosen = j.applications.filter((a) => a.status === "chosen").length;
        const s = SKILLS.find((x) => x.value === j.job_type);
        return (
          <Link key={j.id} href={`/viec-cua-toi?tin=${j.id}`} className="card flex flex-col gap-3 active:scale-[.98]">
            <span className="flex items-center gap-3">
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-mint text-3xl" aria-hidden><Ico e={s?.icon ?? "🧑‍🌾"} /></span>
              <span className="min-w-0">
                <b className="block text-lg leading-tight">{jobTitle(j, s?.label ?? j.job_type)}</b>
                <span className="text-stone-600">{formatDateVN(j.work_date)}, cần {j.workers_needed} người</span>
              </span>
            </span>
            <span className="flex flex-wrap gap-x-4 gap-y-1">
              <span><Ico e="📞" /> <b>{pending} người</b> đã gọi, chưa hẹn</span>
              <span><Ico e="✅" /> Đã hẹn {chosen}, cần {j.workers_needed}</span>
            </span>
            <span className="btn-primary">{pending ? "Xem ai đã gọi" : "Xem tin"}</span>
          </Link>
        );
      })}
    </section>
  );
}
