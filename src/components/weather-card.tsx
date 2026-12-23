"use client";

import { Ico } from "@/components/ico";
import { useEffect, useState } from "react";
import { TileSheet } from "./tile-sheet";
import { adviceFor, describe, parseOpenMeteo, weatherUrl, type Weather } from "@/lib/weather";

const TONE = {
  rain: "bg-sky-50 text-sky-950 border-sky-300",
  storm: "bg-red-50 text-red-950 border-red-300",
  hot: "bg-orange-50 text-orange-950 border-orange-300",
  ok: "bg-green-50 text-green-950 border-green-300",
} as const;

/** Thời tiết tại ruộng, lấy ở trình duyệt, nhớ 15 phút. */
function useWeather(lat: number | null, lng: number | null) {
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

  return { w, failed };
}

const TILE_TONE = { rain: "bg-sky-50", storm: "bg-red-50", hot: "bg-orange-50", ok: "bg-green-50" } as const;

/** Ô thời tiết: icon + nhiệt độ; chạm vào xem lời nhắc tưới / che chắn / hoãn phun thuốc. */
export function WeatherTile({ lat, lng, crops, sprayDays, variant }: { lat: number | null; lng: number | null; crops: string[]; sprayDays: number[]; variant?: "tile" | "nav" | "chip" | "info" }) {
  const { w, failed } = useWeather(lat, lng);
  const d = w ? describe(w.code) : null;
  const a = w ? adviceFor(w, { crops, sprayDays }) : null;
  return (
    <TileSheet
      icon={d?.icon ?? "🌦️"}
      label="Thời tiết"
      value={w ? variant === "info" ? `${a!.tone === "ok" ? d!.label : a!.tone === "rain" ? (/^Đang/.test(a!.title) ? "Đang mưa" : "Sắp có mưa") : a!.tone === "storm" ? "Có giông" : "Nắng nóng"}, ${Math.round(w.temp)} độ` : `${Math.round(w.temp)}°C` : failed || lat == null ? "—" : "..."}
      sub={variant === "info" ? (a ? (a.tone === "ok" ? "Trời làm đồng được" : a.tone === "hot" ? "Tưới sáng sớm, chiều mát" : "Khoan phun thuốc") : failed || lat == null ? "Chưa có thời tiết" : "Đang tải") : a ? (a.tone === "rain" ? "Sắp mưa" : a.tone === "storm" ? "Giông" : a.tone === "hot" ? "Nắng nóng" : d!.label) : null}
      tone={a ? TILE_TONE[a.tone] : "bg-white"}
      title="Thời tiết tại ruộng"
      variant={variant}
    >
      {lat == null || lng == null ? (
        <p className="rounded-2xl bg-white p-4">Lưu vị trí ruộng trong hồ sơ để app báo thời tiết tại ruộng.</p>
      ) : failed ? (
        <p className="rounded-2xl bg-white p-4">Chưa lấy được thời tiết. Bạn kiểm tra mạng rồi mở lại nhé.</p>
      ) : !w || !d || !a ? (
        <p>Đang tải...</p>
      ) : (
        <section className={`rounded-2xl border-2 p-4 ${TONE[a.tone]}`}>
          <p className="text-xl font-bold">
            <Ico e={d.icon} /> {d.label}, {Math.round(w.temp)}°C
          </p>
          <p>12 giờ tới: khả năng mưa {w.rainProb12h}%</p>
          <p className="mt-3 text-lg font-bold">{a.title}</p>
          <ul className="mt-1 list-disc space-y-2 pl-5 text-lg">
            {a.tips.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </section>
      )}
    </TileSheet>
  );
}
