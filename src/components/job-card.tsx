import Link from "next/link";
import { splitJobNote } from "@/lib/job-note";
import { formatDateVN, JOB_STATUS_LABEL, SKILLS } from "@/lib/constants";
import { formatWage } from "@/lib/wage";
import { postedByLine } from "@/lib/help";

export type Job = {
  id: string;
  job_type: string;
  work_date: string;
  workers_needed: number;
  commune: string;
  district: string | null;
  wage_note: string | null;
  wage_amount?: number | null;
  wage_unit?: string | null;
  note: string | null;
  status: string;
  lat?: number | null;
  lng?: number | null;
  pay_kind?: string | null;
  for_name?: string | null;
  for_phone?: string | null;
};

export const JOB_COLUMNS =
  "id, job_type, work_date, workers_needed, commune, district, lat, lng, wage_note, wage_amount, wage_unit, note, status, pay_kind, for_name, for_phone";

/**
 * Card tin việc: tiền công to nhất, rồi ngày, khoảng cách, số người; nút bấm (children) ở dưới.
 * full: hiện cả ghi chú và đường đi (trang chi tiết, việc của tôi). Không full thì chạm card mở trang chi tiết.
 */
export function JobCard({
  job,
  children,
  distance,
  ownerName,
  ownerRating,
  ownerMood,
  spotsLeft,
  full = false,
  main = false,
}: {
  job: Job;
  children?: React.ReactNode;
  distance?: string | null;
  ownerName?: string | null;
  ownerRating?: string | null;
  ownerMood?: { icon: string; label: string; note: string | null } | null;
  spotsLeft?: number | null;
  full?: boolean;
  /** Trang chi tiết của tin: tên việc là tiêu đề chính (h1). */
  main?: boolean;
}) {
  const s = SKILLS.find((x) => x.value === job.job_type);
  const wage = formatWage(job.wage_amount, job.wage_unit);
  const open = job.status === "open";
  const swap = job.pay_kind === "doi_cong" || job.pay_kind === "ca_hai";
  const sub = [postedByLine(ownerName, job.for_name), ownerRating, job.commune].filter(Boolean).join(" · ");
  // Tin đăng từ tiến độ mùa vụ: tên việc làm tiêu đề, loại việc lùi xuống dòng phụ
  const { tasks, extra } = splitJobNote(job.note);
  // Trang chi tiết: tên việc là tiêu đề chính của trang
  const Heading = main ? "h1" : "h3";

  const body = (
    <>
      <div className="flex items-center gap-3">
        <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-mint text-3xl" aria-hidden>
          {s?.icon ?? "🧑‍🌾"}
        </span>
        <div className="min-w-0 flex-1">
          <Heading className="line-clamp-2 text-lg leading-tight font-bold">{tasks.length ? tasks.join(" · ") : (s?.label ?? job.job_type)}</Heading>
          {tasks.length > 0 && <p className="truncate text-sm text-stone-600">{s?.label ?? job.job_type}</p>}
          <p className="truncate text-stone-600">{sub}</p>
        </div>
        {!open && (
          <span className="shrink-0 rounded-full bg-stone-100 px-3 py-1 text-sm font-semibold text-stone-700">{JOB_STATUS_LABEL[job.status] ?? job.status}</span>
        )}
      </div>
      {swap && (
        <p className="flex flex-wrap items-center gap-2" data-testid="swap-tag">
          <span className="rounded-full bg-amber-100 px-3 py-1 font-bold text-amber-900">🤝 Đổi công{job.pay_kind === "ca_hai" ? " + tiền" : ""}</span>
          <span className="text-sm text-stone-600">Chỉ bà con trong ấp thấy</span>
        </p>
      )}
      {job.pay_kind === "doi_cong" ? null : <p className="text-2xl font-extrabold text-brand">
        {wage ? (
          <>
            {wage.amount} <span className="text-base font-semibold text-stone-600">{wage.unit}</span>
          </>
        ) : (
          <span className="text-xl">{job.wage_note ? `💰 ${job.wage_note}` : "Tiền công thoả thuận"}</span>
        )}
      </p>}
      {job.pay_kind === "doi_cong" && <p className="text-xl font-extrabold text-amber-900">1 ngày làm = 1 công, giúp lại sau</p>}
      {job.pay_kind !== "doi_cong" && wage && job.wage_note && <p className="-mt-2 text-stone-700">💰 {job.wage_note}</p>}
      <p className="flex flex-wrap gap-x-4 gap-y-1 text-stone-800">
        <span>📅 {formatDateVN(job.work_date)}</span>
        {distance ? <span>📍 {distance}</span> : !sub.includes(job.commune) && <span>📍 {job.commune}</span>}
        <span>👥 {spotsLeft != null && open ? `còn ${spotsLeft} chỗ` : `cần ${job.workers_needed} người`}</span>
      </p>
      {ownerMood && (
        <p className="rounded-2xl bg-amber-50 px-3 py-2 text-amber-950">
          {ownerMood.icon} {ownerMood.note ? `“${ownerMood.note}”` : ownerMood.label}
        </p>
      )}
    </>
  );

  return (
    <article className="card flex flex-col gap-3">
      {full ? (
        <>
          {body}
          {tasks.length > 0 ? (
            <div className="rounded-2xl bg-stone-50 p-3" data-testid="job-tasks">
              <p className="font-bold">📋 Việc cần làm</p>
              <ul className="mt-1 list-disc pl-6">
                {tasks.map((t) => <li key={t}>{t}</li>)}
              </ul>
              {extra && <p className="mt-2 whitespace-pre-line"><b>Ghi thêm:</b> {extra}</p>}
            </div>
          ) : (
            job.note && <p className="rounded-2xl bg-stone-50 p-3 whitespace-pre-line">{job.note}</p>
          )}
          {job.lat != null && job.lng != null && (
            <a
              href={`https://www.google.com/maps/dir/?api=1&destination=${job.lat},${job.lng}`}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-brand underline"
            >
              🗺️ Xem đường tới chỗ làm
            </a>
          )}
        </>
      ) : (
        <Link href={`/viec/${job.id}`} className="flex flex-col gap-3">
          {body}
          {tasks.length > 0
            ? extra && <p className="line-clamp-2 text-stone-600">Ghi thêm: {extra}</p>
            : job.note && <p className="line-clamp-2 text-stone-600">{job.note}</p>}
        </Link>
      )}
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </article>
  );
}
