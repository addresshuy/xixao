"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { SelectBox } from "@/components/select-box";

type Opt = { value: string; label: string };

/** Hai ô chọn "Xem tin" và "Ở đâu": chọn là danh sách đổi liền. */
export function FeedFilters({ loai, scope, kinds, scopes }: { loai: string; scope: string; kinds: Opt[]; scopes: Opt[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const go = (l: string, s: string) => {
    const q = new URLSearchParams();
    if (l) q.set("loai", l);
    if (s !== "gan") q.set("xa", s);
    const qs = q.toString();
    start(() => router.push(qs ? `/trang-chu?${qs}` : "/trang-chu", { scroll: false }));
  };
  return (
    <div className={`grid grid-cols-2 gap-2.5 ${pending ? "opacity-60" : ""}`} aria-busy={pending}>
      <SelectBox label="Xem tin" value={loai} options={[{ value: "", label: "Tất cả" }, ...kinds]} onChange={(v) => go(v, scope)} testid="filter-kind" />
      <SelectBox label="Ở đâu" value={scope} options={scopes} onChange={(v) => go(loai, v)} testid="filter-scope" />
    </div>
  );
}
