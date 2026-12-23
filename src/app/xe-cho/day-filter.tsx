"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { SelectBox } from "@/components/select-box";

export function DayFilter({ value, options }: { value: string; options: { value: string; label: string }[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <div className={pending ? "opacity-60" : ""}>
      <SelectBox label="Lúc nào" value={value} options={options} testid="filter-day" onChange={(v) => start(() => router.replace(v ? `/xe-cho?ngay=${v}` : "/xe-cho", { scroll: false }))} />
    </div>
  );
}
