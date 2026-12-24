import { Ico } from "@/components/ico";
import Link from "next/link";
import { splitJobNote } from "@/lib/job-note";
import { formatDateFull, formatDateVN, JOB_STATUS_LABEL, SKILLS, todayVN } from "@/lib/constants";
import { lunarShort } from "@/lib/lunar";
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

/** Tin gấp: còn thiếu người mà chỉ còn dưới 3 ngày. Chỉ xét khi biết còn thiếu mấy người (tin của người khác). */
export function isUrgent(job: Pick<Job, "status" | "work_date">, spotsLeft: number | null | undefined) {
  return job.status === "open" && spotsLeft != null && spotsLeft > 0 && job.work_date < todayVN(3);
}

function Fact({ icon, label, value }: { icon: string; label: string; value: string }) {
  return (
    <div className="flex items-start gap-3">
      <span className="mt-0.5 text-xl text-brand"><Ico e={icon} /></span>
      <div>
        <dt className="text-sm text-stone-600">{label}</dt>
        <dd className="font-semibold">{value}</dd>
      </div>
    </div>
  );
}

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
  head,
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
  /** Dải loại tin + người đăng (bảng tin); có thì dòng tên dưới tiêu đề không lặp lại. */
  head?: React.ReactNode;
}) {
  const s = SKILLS.find((x) => x.value === job.job_type);
  const wage = formatWage(job.wage_amount, job.wage_unit);
  const open = job.status === "open";
  const swap = job.pay_kind === "doi_cong" || job.pay_kind === "ca_hai";
  const urgent = isUrgent(job, spotsLeft);
  const sub = head ? "" : [postedByLine(ownerName, job.for_name), ownerRating].filter(Boolean).join(", ");
  // Tin đăng từ tiến độ mùa vụ: tên việc làm tiêu đề, loại việc lùi xuống dòng phụ
  const { tasks, extra } = splitJobNote(job.note);
  // Trang chi tiết: tên việc là tiêu đề chính của trang
  const Heading = main ? "h1" : "h3";
  const need = spotsLeft != null && open ? `còn thiếu ${spotsLeft} người` : `cần ${job.workers_needed} người`;
  const where = distance ? (/cây số/.test(distance) ? `cách nhà ${distance.toLowerCase()}` : distance.toLowerCase()) : `ở ${job.commune}`;

  const body = (
    <>
      {open && urgent && (
        <p className="flex flex-wrap items-center gap-2" data-testid="urgent">
          <span className="inline-flex items-center gap-1.5 rounded-xl bg-red-700 px-3 py-1 text-base leading-tight font-extrabold text-white">
            <Ico e="⏰" /> CẦN GẤP
          </span>
          <span className="font-bold text-amber-900">{need.replace("còn", "Còn").replace("cần", "Cần")}</span>
        </p>
      )}
      <div className="flex items-center gap-3">
        <span className="flex h-15 w-15 shrink-0 items-center justify-center rounded-2xl bg-mint text-3xl text-brand" aria-hidden>
          <Ico e={s?.icon ?? "🧑‍🌾"} />
        </span>
        <div className="min-w-0 flex-1">
          <Heading className={`leading-tight font-bold ${main ? "text-2xl" : "line-clamp-2 text-lg"}`}>{tasks.length ? tasks.join(", ") : (s?.label ?? job.job_type)}</Heading>
          {sub && <p className="text-stone-600">{sub}</p>}
        </div>
        {!open && (
          <span className="shrink-0 rounded-xl bg-stone-100 px-3 py-1 text-sm font-semibold text-stone-700">{JOB_STATUS_LABEL[job.status] ?? job.status}</span>
        )}
      </div>
      {swap && (
        <p className="flex flex-wrap items-center gap-2" data-testid="swap-tag">
          <span className="rounded-xl bg-amber-100 px-3 py-1 font-bold text-amber-900"><Ico e="🤝" /> Đổi công{job.pay_kind === "ca_hai" ? " + tiền" : ""}</span>
          <span className="text-sm text-stone-600">Chỉ bà con trong ấp thấy</span>
        </p>
      )}
      {job.pay_kind === "doi_cong" ? (
        <p className="text-xl font-extrabold text-amber-900">1 ngày làm = 1 công, giúp lại sau</p>
      ) : (
        <p className="flex flex-wrap items-baseline gap-x-2 text-3xl leading-tight font-extrabold text-brand-dark">
          {wage ? (
            <>
              {wage.amount} <span className="text-base font-semibold text-stone-600">{wage.unit}</span>
            </>
          ) : (
            <span className="text-xl">{job.wage_note || "Tiền công thoả thuận"}</span>
          )}
        </p>
      )}
      {job.pay_kind !== "doi_cong" && wage && job.wage_note && <p className="-mt-2 text-stone-700">{job.wage_note}</p>}
      {full ? (
        <dl className="flex flex-col gap-2">
          <Fact icon="📅" label="Ngày làm" value={`${formatDateFull(job.work_date)} (${lunarShort(job.work_date)})`} />
          <Fact icon="📍" label="Chỗ làm" value={`${job.commune}${distance ? `, ${where}` : ""}`} />
          <Fact icon="👥" label="Số người" value={need[0].toUpperCase() + need.slice(1)} />
        </dl>
      ) : (
        <p>
          <b className="font-semibold">{formatDateVN(job.work_date)}</b>, {where}
          {!urgent && `, ${need}`}
        </p>
      )}
      {ownerMood && (
        <p className={`text-amber-950 ${urgent ? "" : "rounded-2xl bg-amber-50 px-3 py-2"}`}>
          <Ico e={ownerMood.icon} /> {ownerMood.note ? `“${ownerMood.note}”` : ownerMood.label}
        </p>
      )}
    </>
  );

  return (
    <article className={`card flex flex-col gap-3 ${job.status === "open" && isUrgent(job, spotsLeft) ? "border-amber-300! bg-amber-50!" : ""}`}>
      {head}
      {full ? (
        <>
          {body}
          {tasks.length > 0 ? (
            <div className="rounded-2xl bg-stone-50 p-3" data-testid="job-tasks">
              <p className="font-bold"><Ico e="📋" /> Việc cần làm</p>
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
              <Ico e="🗺" /> Xem đường tới chỗ làm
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
