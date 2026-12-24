"use client";

import { Ico } from "@/components/ico";
import dynamic from "next/dynamic";
import { useState } from "react";
import type { LatLng } from "./map-picker";

// Leaflet đọc `window` khi import, nên chỉ tải trên trình duyệt.
const MapPicker = dynamic(() => import("./map-picker"), {
  ssr: false,
  loading: () => (
    <div className="flex h-64 items-center justify-center rounded-xl bg-stone-100 text-stone-500">
      Đang tải bản đồ...
    </div>
  ),
});

/** Chọn vị trí: lấy GPS hoặc chạm lên bản đồ. Ghi vào 2 ô ẩn `lat`, `lng` của form. */
export function LocationPicker({
  defaultLat,
  defaultLng,
  hint,
  title = "Vị trí",
}: {
  defaultLat: number | null;
  defaultLng: number | null;
  hint: string;
  title?: string;
}) {
  const [pos, setPos] = useState<LatLng | null>(
    defaultLat != null && defaultLng != null ? { lat: defaultLat, lng: defaultLng } : null,
  );
  const [status, setStatus] = useState<"idle" | "loading" | "error">("idle");
  const [showMap, setShowMap] = useState(false);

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
    <div className="rounded-2xl bg-white p-4 border border-stone-200">
      <input type="hidden" name="lat" value={pos?.lat ?? ""} />
      <input type="hidden" name="lng" value={pos?.lng ?? ""} />
      <p className="font-semibold">{pos ? <><Ico e="📍" /> Đã có vị trí</> : title}</p>
      <p className="text-stone-600">{hint}</p>

      <div className="mt-3 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={locate}
          disabled={status === "loading"}
          className="rounded-xl bg-stone-100 px-3 py-3 font-semibold active:bg-stone-200"
        >
          {status === "loading" ? "Đang lấy..." : pos ? "Lấy lại chỗ tôi đang đứng" : "Lấy chỗ tôi đang đứng"}
        </button>
        <button
          type="button"
          onClick={() => setShowMap((v) => !v)}
          className="rounded-xl bg-stone-100 px-3 py-3 font-semibold active:bg-stone-200"
        >
          {showMap ? "Ẩn bản đồ" : <><Ico e="🗺" /> Chọn trên bản đồ</>}
        </button>
      </div>

      {(showMap || status === "error") && (
        <div className="mt-3">
          <MapPicker value={pos} onChange={setPos} />
          <p className="mt-2 text-stone-600">
            {pos ? <>Kéo ghim <Ico e="📍" /> hoặc chạm chỗ khác để chỉnh.</> : <>Chạm lên bản đồ để đặt ghim <Ico e="📍" />.</>}
          </p>
        </div>
      )}

      {status === "error" && (
        <p className="mt-2 text-red-700">
          Không lấy được GPS. Bạn chạm lên bản đồ để chọn chỗ, hoặc bỏ qua cũng được.
        </p>
      )}
    </div>
  );
}
