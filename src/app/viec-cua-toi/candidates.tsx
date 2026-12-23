import { Ico } from "@/components/ico";
import Link from "next/link";
import { ContactButtons } from "@/components/contact-buttons";
import { ReportButton } from "@/components/report-button";
import type { Worker } from "@/components/worker-card";
import { formatDateVN, localPhone, todayVN } from "@/lib/constants";
import { initial } from "@/lib/xom";
import { activeMood, isLooking } from "@/lib/moods";
import { experienceLabel, formatRating, reliabilityLabel } from "@/lib/specialties";
import { decideApplication, rateWorker } from "./rate-actions";

export type Candidate = {
  worker: Worker;
  /** null: gọi từ trước khi app ghi danh sách, chưa có trạng thái. */
  status: string | null;
  /** Người làm tự ghi là đã hẹn làm. */
  booked: boolean;
  calledAt: string | null;
  channel: string | null;
  stars: number | null;
};

const ORDER: Record<string, number> = { chosen: 1, pending: 2, none: 2, later: 3, no_show: 4, withdrawn: 5 };
/** Người vừa gọi (mở từ thông báo) đứng đầu, rồi người đã hẹn, rồi người gọi sau cùng. */
export const sortCandidates = (list: Candidate[], first?: string) =>
  list.sort((a, b) => {
    const rank = (c: Candidate) => (c.worker.id === first ? 0 : ORDER[c.status ?? "none"]);
    return rank(a) - rank(b) || Number(b.booked) - Number(a.booked) || (b.calledAt ?? "").localeCompare(a.calledAt ?? "");
  });

/** "Gọi lúc 7 giờ 15, hôm nay" */
function calledLine(c: Candidate) {
  if (!c.calledAt) return null;
  const at = new Date(c.calledAt);
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(at);
  const [h, m] = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "Asia/Ho_Chi_Minh" }).format(at).split(":").map(Number);
  const when = day === todayVN(-1) ? "hôm qua" : formatDateVN(day).toLowerCase();
  return `${c.channel === "zalo" ? "Nhắn Zalo" : "Gọi"} lúc ${h} giờ${m ? ` ${m}` : ""}, ${when}`;
}

function Decide({ jobId, workerId, decision, label, danger, text }: { jobId: string; workerId: string; decision: string; label: string; danger?: boolean; text?: boolean }) {
  return (
    <form action={decideApplication} >
      <input type="hidden" name="job_id" value={jobId} />
      <input type="hidden" name="worker_id" value={workerId} />
      <input type="hidden" name="decision" value={decision} />
      <button
        className={text ? "min-h-11 text-stone-600 underline" : danger ? "flex min-h-13 w-full items-center justify-center rounded-2xl bg-red-50 px-4 text-lg font-bold text-red-800" : "btn-soft w-full"}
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
            <Ico e="⭐" />
          </button>
        ))}
      </div>
      {stars != null && <p className="text-sm text-stone-600">Bạn đã chấm {stars} sao. Chạm lại để đổi.</p>}
    </form>
  );
}

/** Ai đã gọi về tin này: tên, số điện thoại, gọi lại; bên thuê ghi "Đã hẹn người này", báo không tới, chấm sao. */
export function Candidates({
  job,
  list,
  today,
  caller,
}: {
  job: { id: string; status: string; work_date: string; workers_needed: number };
  list: Candidate[];
  today: string;
  /** Người vừa gọi (mở từ thông báo). */
  caller?: string;
}) {
  const chosen = list.filter((c) => c.status === "chosen").length;
  const left = job.workers_needed - chosen;
  const started = job.work_date <= today || job.status === "done";
  if (list.length === 0) {
    return job.status === "open" ? (
      <p className="w-full rounded-2xl bg-stone-50 p-3 text-stone-600">Chưa ai gọi. Người làm gần bạn đang thấy tin này, ai gọi thì app ghi tên và số vào đây.</p>
    ) : null;
  }
  return (
    <section className="flex w-full flex-col gap-3" aria-label="Người đã liên hệ">
      <p className={`self-start rounded-xl px-3 py-1 font-bold ${left <= 0 ? "bg-mint text-brand-dark" : "bg-amber-100 text-amber-900"}`} data-testid="job-count">
        {left <= 0 ? `Đã hẹn đủ ${chosen} người` : `Đã hẹn ${chosen}, còn cần ${left} người`}
      </p>
      <h3 className="text-xl font-bold">{list.length} người đã liên hệ</h3>
      {list.map((c) => {
        const w = c.worker;
        const mood = activeMood(w);
        const rating = formatRating(w.rating_avg, w.rating_count);
        const rel = reliabilityLabel(w.kept_count, w.no_show_count);
        const exp = experienceLabel(w.experience_years);
        const name = w.full_name ?? "Người làm";
        const off = c.status === "withdrawn" || c.status === "no_show";
        const fresh = c.worker.id === caller && !off && c.status !== "chosen";
        const [tag, tagCls] =
          c.status === "chosen"
            ? ["Đã hẹn làm", "bg-mint text-brand-dark"]
            : c.status === "withdrawn"
              ? ["Báo không đi được", "bg-stone-200 text-stone-800"]
              : c.status === "no_show"
                ? ["Không tới", "bg-red-50 text-red-800"]
                : c.booked
                  ? ["Người này ghi là đã hẹn làm", "bg-amber-100 text-amber-900"]
                  : ["Chưa hẹn", "bg-amber-100 text-amber-900"];
        return (
          <article key={w.id} className={`flex flex-col gap-2 rounded-3xl border p-3 ${fresh ? "border-amber-300 bg-amber-50" : off ? "border-stone-200 bg-stone-50" : "border-stone-200 bg-white"}`} aria-label={name}>
            {fresh && <p className="text-lg font-bold text-amber-900">Có người gọi bạn</p>}
            <div className="flex items-center gap-3">
              <span className="flex h-13 w-13 shrink-0 items-center justify-center rounded-full bg-mint text-xl font-extrabold text-brand-dark" aria-hidden>{initial(name)}</span>
              <div className="min-w-0">
                <Link href={`/nguoi/${w.id}`} className="block text-lg leading-tight font-bold">{name}</Link>
                <p className="leading-tight text-stone-600">{calledLine(c)}</p>
              </div>
            </div>
            {w.phone && !off && <p className="text-2xl font-extrabold tracking-wide text-brand-dark" data-testid="caller-phone">{localPhone(w.phone).replace(/^(\d{4})(\d{3})(\d{3})$/, "$1 $2 $3")}</p>}
            <span className={`self-start rounded-xl px-3 py-1 text-sm font-bold ${tagCls}`}>{tag}</span>
            <ul className="text-stone-700">
              {(exp || rating) && <li>{[exp, rating && `được ${rating}`].filter(Boolean).join(", ")}</li>}
              {!!w.vouch_count && <li className="font-semibold text-brand-dark"><Ico e="🏡" /> {w.vouch_count} nhà quanh đây biết nhà này</li>}
              {rel && <li className={rel.good ? "text-green-800" : "font-semibold text-red-700"}>{rel.good ? <Ico e="⏰" /> : <Ico e="⚠" />} {rel.text}</li>}
              {w.specialties.length > 0 && <li>{w.specialties.join(", ")}</li>}
              {mood && <li className={isLooking(mood) ? "text-green-800" : "text-stone-600"}><Ico e={mood.icon} /> “{mood.label}”</li>}
            </ul>
            {c.status !== "withdrawn" && (
              <div className="flex flex-col gap-2">
                <ContactButtons toId={w.id} phone={w.phone ?? null} jobId={job.id} again />
                {!off && c.status !== "chosen" && job.status !== "done" && job.status !== "expired" && <Decide jobId={job.id} workerId={w.id} decision="chosen" label="Đã hẹn người này" />}
                {c.status === "chosen" && started && <Decide jobId={job.id} workerId={w.id} decision="no_show" label="Không tới" danger />}
                {c.status === "no_show" && <Decide jobId={job.id} workerId={w.id} decision="chosen" label="Bấm nhầm, có tới" />}
                {c.status === "chosen" && started && (
                  <div>
                    <p className="font-semibold">Chấm sao cho {name}</p>
                    <Stars jobId={job.id} toId={w.id} name={name} stars={c.stars} />
                  </div>
                )}
                <div className="flex flex-wrap items-center gap-x-4">
                  {c.status === "chosen" && !started && <Decide jobId={job.id} workerId={w.id} decision="pending" label="Bỏ hẹn" text />}
                  <ReportButton profileId={w.id} what="người này" />
                </div>
              </div>
            )}
          </article>
        );
      })}
    </section>
  );
}
