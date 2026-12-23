"use client";

import { Check, Phone, X } from "lucide-react";
import Link from "next/link";
import { useState, useTransition } from "react";
import { answerCall } from "@/app/cho/don/actions";

/**
 * Câu hỏi sau khi gọi: chốt giá chưa (mua bán) hoặc nhận chở chưa (xe chở hàng).
 * Chốt rồi thì mở trang ghi giá; hai nút kia trả lời tại chỗ.
 */
export function AskCall({ callId, title, sub, detail, yes, yesHref, later, no, onDone }: {
  callId: number;
  title: string;
  /** "Bạn vừa gọi Chú Bảy Lợi" */
  sub: string;
  detail?: string | null;
  yes: string;
  yesHref: string;
  later: string;
  no: string;
  onDone?: (a: "chua" | "khong") => void;
}) {
  const [pending, start] = useTransition();
  const [failed, setFailed] = useState(false);
  const send = (a: "chua" | "khong") =>
    start(async () => {
      const ok = await answerCall(callId, a).catch(() => false);
      setFailed(!ok);
      if (ok) onDone?.(a);
    });
  return (
    <section className="flex flex-col gap-2.5 rounded-3xl border border-amber-300 bg-amber-50 p-4" aria-live="polite" data-testid="ask-call">
      <div>
        <p className="font-semibold text-stone-700">{sub}</p>
        <p className="text-2xl leading-tight font-extrabold text-brand-dark">{title}</p>
        {detail && <p className="mt-1">{detail}</p>}
      </div>
      <Link href={yesHref} className="btn-primary"><Check aria-hidden className="h-6 w-6" /> {yes}</Link>
      <button type="button" disabled={pending} onClick={() => send("chua")} className="btn-soft w-full"><Phone aria-hidden className="h-6 w-6" /> {later}</button>
      <button type="button" disabled={pending} onClick={() => send("khong")} className="btn-line w-full text-stone-700!"><X aria-hidden className="h-6 w-6" /> {no}</button>
      {failed && <p className="font-semibold text-red-700" role="alert">Chưa lưu được. Bạn thử lại nhé.</p>}
    </section>
  );
}
