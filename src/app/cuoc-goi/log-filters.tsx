"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { SelectBox } from "@/components/select-box";

export function LogFilters({ xem, luc, kinds, times }: { xem: string; luc: string; kinds: { value: string; label: string }[]; times: { value: string; label: string }[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const go = (x: string, l: string) => start(() => router.replace(`/cuoc-goi?xem=${x}&luc=${l}`, { scroll: false }));
  return (
    <div className={`grid grid-cols-2 gap-3 ${pending ? "opacity-60" : ""}`}>
      <SelectBox label="Xem" value={xem} options={kinds} onChange={(v) => go(v, luc)} />
      <SelectBox label="Lúc nào" value={luc} options={times} onChange={(v) => go(xem, v)} />
    </div>
  );
}
