import Link from "next/link";
import { ContactButtons } from "@/components/contact-buttons";
import { ReportButton } from "@/components/report-button";
import type { Worker } from "@/components/worker-card";
import { activeMood, isLooking } from "@/lib/moods";
import { experienceLabel, formatRating, reliabilityLabel } from "@/lib/specialties";
import { decideApplication, rateWorker } from "./rate-actions";

export type Candidate = {
  worker: Worker;
  status: string | null; // null: chỉ gọi điện, chưa bấm nhận
  applied: boolean;
  calledAt: string | null;
  stars: number | null;
};

const ORDER: Record<string, number> = { chosen: 0, pending: 1, none: 2, later: 3, no_show: 4, withdrawn: 5 };
export const sortCandidates = (list: Candidate[]) => list.sort((a, b) => ORDER[a.status ?? "none"] - ORDER[b.status ?? "none"]);

const timeVN = (iso: string) =>
  new Intl.DateTimeFormat("vi-VN", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit", timeZone: "Asia/Ho_Chi_Minh", hourCycle: "h23" })
    .format(new Date(iso))
    .replace(/-/g, "/");

function Decide({ jobId, workerId, decision, label, primary, danger }: { jobId: string; workerId: string; decision: string; label: string; primary?: boolean; danger?: boolean }) {
  return (
    <form action={decideApplication} className="flex-1">
      <input type="hidden" name="job_id" value={jobId} />
      <input type="hidden" name="worker_id" value={workerId} />
      <input type="hidden" name="decision" value={decision} />
      <button
        className={primary ? "btn-primary" : danger ? "flex min-h-13 w-full items-center justify-center rounded-full bg-red-50 px-4 text-lg font-bold text-red-800" : "btn-soft w-full"}
      >
        {label}
      </button>
    </form>
  );
}

function Stars({ jobId, toId, name, stars }: { jobId: string; toId: string; name: string; stars: number | null }) {
  return (
    <form action={rateWorker} className="w-full">
      <input type="hidden" name="job_id" value={jobId} />
      <input type="hidden" name="to_id" value={toId} />
      <div className="flex gap-1" role="group" aria-label={`Chấm sao cho ${name}`}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            name="stars"
            value={n}
            aria-label={`${n} sao`}
            aria-pressed={stars === n}
            className={`h-12 w-12 rounded-xl text-3xl leading-none ${stars != null && n <= stars ? "" : "opacity-30 grayscale"}`}
          >
            ⭐
          </button>
        ))}
      </div>
      {stars != null && <p className="text-sm text-stone-600">Bạn đã chấm {stars} sao. Chạm lại để đổi.</p>}
    </form>
  );
}

/** "Ai muốn làm": người bấm nhận và người chỉ gọi điện, chủ ruộng chọn / để sau / báo không tới / chấm sao. */
export function Candidates({
  job,
  list,
  today,
}: {
  job: { id: string; status: string; work_date: string; workers_needed: number };
  list: Candidate[];
  today: string;
}) {
  const chosen = list.filter((c) => c.status === "chosen").length;
  const started = job.work_date <= today || job.status === "done";
  if (list.length === 0) {
    return job.status === "open" ? (
      <p className="w-full rounded-xl bg-stone-50 p-3 text-stone-600">Chưa ai nhận. Người làm gần bạn đang thấy tin này.</p>
    ) : null;
  }
  return (
    <section className="flex w-full flex-col gap-2" aria-label="Ai muốn làm">
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-lg font-bold">🙋 Ai muốn làm ({list.filter((c) => c.status !== "withdrawn").length})</p>
        <p className={`shrink-0 font-semibold ${chosen >= job.workers_needed ? "text-green-800" : "text-amber-800"}`}>
          Đã chọn {chosen}/{job.workers_needed}
        </p>
      </div>
      {list.map((c) => {
        const w = c.worker;
        const mood = activeMood(w);
        const rating = formatRating(w.rating_avg, w.rating_count);
        const rel = reliabilityLabel(w.kept_count, w.no_show_count);
        const exp = experienceLabel(w.experience_years);
        const name = w.full_name ?? "Người làm";
        const tone =
          c.status === "chosen" ? "bg-green-50 ring-2 ring-green-600" : c.status === "withdrawn" || c.status === "no_show" ? "bg-stone-100 opacity-80" : "bg-white ring-1 ring-stone-200";
        return (
          <article key={w.id} className={`rounded-2xl p-3 ${tone}`} aria-label={name}>
            <div className="flex items-start justify-between gap-2">
              <Link href={`/nguoi/${w.id}`} className="text-lg font-bold underline decoration-stone-300 underline-offset-4">{name}</Link>
              <span className="shrink-0 font-semibold text-amber-700">{rating ?? "Chưa có sao"}</span>
            </div>
            <p className="flex flex-wrap gap-1 text-sm font-semibold">
              {c.applied && <span className="rounded-full bg-green-100 px-2 py-0.5 text-green-900">🙋 Đã bấm nhận</span>}
              {c.calledAt && <span className="rounded-full bg-sky-100 px-2 py-0.5 text-sky-900">📞 Đã gọi bạn lúc {timeVN(c.calledAt)}</span>}
              {c.status === "chosen" && <span className="rounded-full bg-green-700 px-2 py-0.5 text-white">✅ Đã chọn</span>}
              {c.status === "later" && <span className="rounded-full bg-stone-200 px-2 py-0.5">Để sau</span>}
              {c.status === "withdrawn" && <span className="rounded-full bg-stone-200 px-2 py-0.5">Người này đã rút</span>}
              {c.status === "no_show" && <span className="rounded-full bg-red-100 px-2 py-0.5 text-red-800">❌ Không tới</span>}
            </p>
            <ul className="mt-1 text-stone-700">
              {!!w.vouch_count && <li className="font-semibold text-brand-dark">🏡 {w.vouch_count} nhà quanh đây biết nhà này</li>}
              {exp && <li>🧰 {exp}</li>}
              {rel && <li className={rel.good ? "text-green-800" : "font-semibold text-red-700"}>{rel.good ? "⏰" : "⚠️"} {rel.text}</li>}
              {w.specialties.length > 0 && <li>⭐ {w.specialties.join(" · ")}</li>}
              {mood && (
                <li className={isLooking(mood) ? "text-green-800" : "text-stone-600"}>
                  {mood.icon} “{mood.label}”
                </li>
              )}
            </ul>
            {c.status !== "withdrawn" && (
              <div className="mt-2 flex flex-wrap gap-2">
                {(c.status === null || c.status === "pending" || c.status === "later") && job.status !== "done" && (
                  <>
                    <Decide jobId={job.id} workerId={w.id} decision="chosen" label="✅ Chọn người này" primary />
                    {c.status !== "later" && <Decide jobId={job.id} workerId={w.id} decision="later" label="Để sau" />}
                  </>
                )}
                {c.status === "chosen" && job.status !== "done" && <Decide jobId={job.id} workerId={w.id} decision="pending" label="Bỏ chọn" />}
                {c.status === "chosen" && started && <Decide jobId={job.id} workerId={w.id} decision="no_show" label="❌ Không tới" danger />}
                {c.status === "no_show" && <Decide jobId={job.id} workerId={w.id} decision="chosen" label="Hoàn tác (có tới)" />}
                <div className="flex w-full gap-2">
                  <ContactButtons toId={w.id} phone={w.phone ?? null} jobId={job.id} />
                </div>
                <ReportButton profileId={w.id} what="người này" />
                {c.status === "chosen" && started && (
                  <div className="w-full">
                    <p className="font-semibold">Chấm sao cho {name}</p>
                    <Stars jobId={job.id} toId={w.id} name={name} stars={c.stars} />
                  </div>
                )}
              </div>
            )}
          </article>
        );
      })}
    </section>
  );
}
