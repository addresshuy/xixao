"use client";

import { useTransition } from "react";
import { answerJob } from "@/app/lien-he/actions";

export function CancelButton({ jobId }: { jobId: string }) {
  const [pending, start] = useTransition();
  return (
    <button type="button" disabled={pending} onClick={() => start(async () => void (await answerJob(jobId, "no")))} className="btn-line w-full text-red-800!">
      {pending ? "Đang báo..." : "Báo tôi không đi được"}
    </button>
  );
}
