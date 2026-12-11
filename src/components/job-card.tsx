import { formatDateVN, JOB_STATUS_LABEL, skillLabel } from "@/lib/constants";

export type Job = {
  id: string;
  job_type: string;
  work_date: string;
  workers_needed: number;
  commune: string;
  district: string | null;
  wage_note: string | null;
  note: string | null;
  status: string;
  lat?: number | null;
  lng?: number | null;
};

export function JobCard({
  job,
  children,
  distance,
  ownerName,
  ownerMood,
}: {
  job: Job;
  children?: React.ReactNode;
  distance?: string | null;
  ownerName?: string | null;
  ownerMood?: { icon: string; label: string; note: string | null } | null;
}) {
  const open = job.status === "open";
  return (
    <article className="rounded-2xl bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <h3 className="text-xl font-bold">{skillLabel(job.job_type)}</h3>
        <span
          className={`shrink-0 rounded-full px-3 py-1 text-sm font-semibold ${
            open ? "bg-green-100 text-green-800" : "bg-stone-200 text-stone-700"
          }`}
        >
          {JOB_STATUS_LABEL[job.status] ?? job.status}
        </span>
      </div>
      <ul className="mt-2 space-y-1 text-stone-700">
        <li>📅 {formatDateVN(job.work_date)}</li>
        <li>👥 Cần {job.workers_needed} người</li>
        <li>
          📍 {job.commune}
          {job.district ? `, ${job.district}` : ""}
          {distance && <b className="text-green-800"> · {distance}</b>}
        </li>
        {ownerName && (
          <li>
            🧑‍🌾 {ownerName}
            {ownerMood && (
              <span className="ml-1 inline-block rounded-full bg-stone-100 px-2 text-stone-800">
                {ownerMood.icon} {ownerMood.label.toLowerCase()}
              </span>
            )}
            {ownerMood?.note && <span className="block text-stone-600">“{ownerMood.note}”</span>}
          </li>
        )}
        {job.lat != null && job.lng != null && (
          <li>
            <a
              href={`https://www.google.com/maps/dir/?api=1&destination=${job.lat},${job.lng}`}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-green-800 underline"
            >
              🗺️ Xem đường tới chỗ làm
            </a>
          </li>
        )}
        {job.wage_note && <li>💰 {job.wage_note}</li>}
      </ul>
      {job.note && <p className="mt-2 whitespace-pre-line rounded-xl bg-stone-50 p-3">{job.note}</p>}
      {children && <div className="mt-3 flex flex-wrap gap-2">{children}</div>}
    </article>
  );
}
