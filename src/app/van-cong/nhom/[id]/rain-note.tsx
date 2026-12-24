"use client";

import { Ico } from "@/components/ico";
import { useEffect, useState } from "react";
import { formatDateVN } from "@/lib/constants";
import { heavyRainDays, rainDaysUrl } from "@/lib/weather";

/** Trời mưa lớn đúng ngày làm của nhà nào trong nhóm thì nhắc dời lịch. */
export function RainNote({ lat, lng, turns }: { lat: number; lng: number; turns: { date: string; name: string }[] }) {
  const [rain, setRain] = useState<string[] | null>(null);
  useEffect(() => {
    let off = false;
    fetch(rainDaysUrl(lat, lng))
      .then((r) => r.json())
      .then((j) => !off && setRain(heavyRainDays(j)))
      .catch(() => {});
    return () => {
      off = true;
    };
  }, [lat, lng]);
  const hit = (rain ?? []).flatMap((d) => turns.filter((t) => t.date === d).map((t) => ({ ...t })));
  if (!hit.length) return null;
  return (
    <p className="rounded-2xl bg-amber-50 p-3 text-amber-950" role="status">
      <Ico e="🌧" /> Trời mưa lớn {hit.map((h) => `ngày ${formatDateVN(h.date)} (ruộng ${h.name})`).join(", ")}. Cả nhóm cân nhắc dời ngày rồi bấm “Báo cả nhóm”.
    </p>
  );
}
