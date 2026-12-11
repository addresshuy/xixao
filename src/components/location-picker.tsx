"use client";

import { useState } from "react";

/** Nút lấy vị trí GPS; ghi vào 2 ô ẩn `lat`, `lng` của form. */
export function LocationPicker({
  defaultLat,
  defaultLng,
  hint,
}: {
  defaultLat: number | null;
  defaultLng: number | null;
  hint: string;
}) {
  const [pos, setPos] = useState(
    defaultLat != null && defaultLng != null ? { lat: defaultLat, lng: defaultLng } : null,
  );
  const [status, setStatus] = useState<"idle" | "loading" | "error">("idle");

  function locate() {
    if (!navigator.geolocation) {
      setStatus("error");
      return;
    }
    setStatus("loading");
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setPos({ lat: p.coords.latitude, lng: p.coords.longitude });
        setStatus("idle");
      },
      () => setStatus("error"),
      { enableHighAccuracy: true, timeout: 15000 },
    );
  }

  return (
    <div className="rounded-2xl bg-white p-4 shadow-sm">
      <input type="hidden" name="lat" value={pos?.lat ?? ""} />
      <input type="hidden" name="lng" value={pos?.lng ?? ""} />
      <p className="font-semibold">{pos ? "📍 Đã có vị trí" : "📍 Vị trí của bạn"}</p>
      <p className="text-stone-600">{hint}</p>
      <button
        type="button"
        onClick={locate}
        disabled={status === "loading"}
        className="mt-3 w-full rounded-xl bg-stone-100 px-4 py-3 font-semibold active:bg-stone-200"
      >
        {status === "loading" ? "Đang lấy vị trí..." : pos ? "Cập nhật vị trí" : "Lấy vị trí hiện tại"}
      </button>
      {status === "error" && (
        <p className="mt-2 text-red-700">
          Không lấy được vị trí. Bạn bật định vị (GPS) rồi thử lại, hoặc bỏ qua cũng được.
        </p>
      )}
    </div>
  );
}
