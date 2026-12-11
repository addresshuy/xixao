"use client";

import { useEffect, useState } from "react";
import { adviceFor, describe, parseOpenMeteo, weatherUrl, type Weather } from "@/lib/weather";

const TONE = {
  rain: "bg-sky-50 text-sky-950 border-sky-300",
  storm: "bg-red-50 text-red-950 border-red-300",
  hot: "bg-orange-50 text-orange-950 border-orange-300",
  ok: "bg-green-50 text-green-950 border-green-300",
} as const;

/** Thời tiết tại ruộng và lời nhắc tưới / che chắn / hoãn phun thuốc. Lấy ở trình duyệt, 15 phút 1 lần. */
export function WeatherCard({ lat, lng, crops, sprayDays }: { lat: number | null; lng: number | null; crops: string[]; sprayDays: number[] }) {
  const [w, setW] = useState<Weather | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (lat == null || lng == null) return;
    const key = `wx:${lat.toFixed(2)},${lng.toFixed(2)}`;
    let alive = true;
    const cached = (): Weather | null => {
      try {
        const c = JSON.parse(sessionStorage.getItem(key) ?? "null");
        return c && Date.now() - c.at < 15 * 60_000 ? c.w : null;
      } catch {
        return null;
      }
    };
    const hit = cached();
    (hit
      ? Promise.resolve(hit)
      : fetch(weatherUrl(lat, lng))
          .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
          .then((j) => {
            const parsed = parseOpenMeteo(j);
            try {
              sessionStorage.setItem(key, JSON.stringify({ at: Date.now(), w: parsed }));
            } catch {}
            return parsed;
          })
    )
      .then((parsed) => alive && setW(parsed))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [lat, lng]);

  if (lat == null || lng == null)
    return <p className="rounded-2xl bg-white p-4 text-stone-600 shadow-sm">🌦️ Lưu vị trí trong hồ sơ để app báo thời tiết tại ruộng.</p>;
  if (failed) return <p className="rounded-2xl bg-white p-4 text-stone-600 shadow-sm">🌦️ Chưa lấy được thời tiết. Bạn kiểm tra mạng rồi mở lại nhé.</p>;
  if (!w) return <div className="h-28 animate-pulse rounded-2xl bg-white shadow-sm" aria-label="Đang tải thời tiết" />;

  const d = describe(w.code);
  const a = adviceFor(w, { crops, sprayDays });
  return (
    <section className={`rounded-2xl border-2 p-4 ${TONE[a.tone]}`} aria-live="polite">
      <div className="flex items-center gap-3">
        <span className="text-5xl" aria-hidden>
          {d.icon}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm">Thời tiết tại ruộng bây giờ</p>
          <p className="text-xl font-bold leading-tight">
            {d.label} · {Math.round(w.temp)}°C
          </p>
          <p className="text-sm">12 giờ tới: khả năng mưa {w.rainProb12h}%</p>
        </div>
      </div>
      <p className="mt-3 text-lg font-bold">{a.title}</p>
      <ul className="mt-1 list-disc space-y-1 pl-5">
        {a.tips.map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ul>
    </section>
  );
}
