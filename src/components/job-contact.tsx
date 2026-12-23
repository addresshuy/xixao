"use client";

import { CalendarCheck } from "lucide-react";
import Link from "next/link";
import { useState, useTransition } from "react";
import { answerJob, callJob, type Answer } from "@/app/lien-he/actions";
import type { MyJobState } from "@/lib/lich";
import { ContactButtons } from "./contact-buttons";

/** Nhãn "Đã hẹn làm" / "Đã gọi, chưa chốt" của mình trên một tin việc. */
export function JobTag({ mine }: { mine: MyJobState }) {
  if (!mine || !["pending", "later", "chosen"].includes(mine.status)) return null;
  const booked = mine.status === "chosen" || mine.booked;
  return (
    <span className={`self-start rounded-xl px-3 py-1 text-sm font-bold ${booked ? "bg-mint text-brand-dark" : "bg-amber-100 text-amber-900"}`} data-testid="my-job-tag">
      {booked ? "Đã hẹn làm" : "Đã gọi, chưa chốt"}
    </span>
  );
}

/** Hai nút trả lời cho việc đã gọi mà chưa chốt. */
export function AnswerButtons({ jobId, later = false, onDone }: { jobId: string; later?: boolean; onDone?: (a: Answer) => void }) {
  const [pending, start] = useTransition();
  const [failed, setFailed] = useState(false);
  const send = (a: Answer) =>
    start(async () => {
      const ok = await answerJob(jobId, a);
      setFailed(!ok);
      if (ok) onDone?.(a);
    });
  return (
    <div className="flex w-full flex-col gap-2">
      <button type="button" disabled={pending} onClick={() => send("booked")} className={later ? "btn-primary" : "btn-soft w-full"}>
        <CalendarCheck aria-hidden className="h-6 w-6 shrink-0" /> Đã hẹn làm
      </button>
      <div className="flex gap-2">
        {later && (
          <button type="button" disabled={pending} onClick={() => onDone?.("open")} className="btn-line flex-1">
            Chưa chốt
          </button>
        )}
        <button type="button" disabled={pending} onClick={() => send("no")} className="btn-line flex-1 text-stone-700!">
          Không làm
        </button>
      </div>
      {failed && <p className="font-semibold text-red-700" role="alert">Chưa lưu được. Bạn thử lại nhé.</p>}
    </div>
  );
}

/**
 * Gọi / Zalo trên tin việc. Bấm là bên thuê nhận được tên và số của mình; xong app hỏi một câu "Hẹn làm chưa?".
 * `clash`: ngày đó đã hẹn làm cho người khác, nhắc để khỏi nhận trùng.
 * Không trả lời cũng được: việc vẫn nằm trong Lịch làm, ghi "chưa chốt".
 */
export function JobContact({ jobId, toId, phone, ownerName, mine = null, clash = null, note = false }: { jobId: string; toId: string; phone: string | null; ownerName?: string | null; mine?: MyJobState; clash?: string | null; note?: boolean }) {
  const [ask, setAsk] = useState<"hoi" | Answer | null>(null);
  const who = ownerName ?? "bên thuê";
  const settled = mine && (mine.status === "chosen" || mine.booked);
  return (
    <div className="flex w-full flex-col gap-2" data-testid="job-contact">
      <JobTag mine={mine} />
      {clash && !settled && (
        <p className="rounded-2xl bg-amber-50 p-3 text-amber-950" data-testid="clash">
          Ngày này bạn đã hẹn làm cho <b>{clash}</b>.
        </p>
      )}
      <ContactButtons
        toId={toId}
        phone={phone}
        jobId={jobId}
        again={!!mine && mine.status !== "withdrawn"}
        onTap={(channel) => {
          void callJob(jobId, channel).then((ok) => {
            if (ok && !settled) setAsk("hoi");
          });
        }}
      />
      {note && !ask && <p className="text-stone-600">Bấm Gọi hay Zalo thì {who} nhận được tên và số của bạn. Lỡ máy vẫn gọi lại cho bạn được.</p>}
      {ask === "hoi" && (
        <section className="flex flex-col gap-2 rounded-2xl border border-stone-200 bg-stone-50 p-3" aria-live="polite" data-testid="ask-booked">
          <p className="text-xl font-bold">Hẹn làm chưa?</p>
          <p className="text-stone-600">{who} đã có tên và số của bạn.</p>
          <AnswerButtons jobId={jobId} later onDone={setAsk} />
        </section>
      )}
      {ask === "booked" && (
        <p className="rounded-2xl bg-mint p-3 font-semibold text-brand-dark" role="status">
          Đã ghi vào lịch, app nhắc bạn tối hôm trước. <Link href="/lich-lam" className="underline">Xem lịch làm</Link>
        </p>
      )}
      {ask === "open" && (
        <p className="rounded-2xl bg-amber-50 p-3 text-amber-950" role="status">
          Việc này nằm trong Lịch làm, ghi là chưa chốt. <Link href="/lich-lam" className="font-semibold underline">Xem lịch làm</Link>
        </p>
      )}
    </div>
  );
}
