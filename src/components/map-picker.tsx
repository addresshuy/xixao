"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { useEffect } from "react";
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from "react-leaflet";

export type LatLng = { lat: number; lng: number };

// Trung tâm ĐBSCL (Cần Thơ) khi chưa có vị trí nào.
const FALLBACK: LatLng = { lat: 10.03, lng: 105.78 };

// Dùng ghim emoji thay ảnh marker mặc định của Leaflet (hay lỗi đường dẫn khi bundle).
const pin = L.divIcon({
  className: "",
  html: '<div style="font-size:40px;line-height:40px;transform:translate(-50%,-100%);filter:drop-shadow(0 2px 2px rgba(0,0,0,.35))">📍</div>',
  iconSize: [0, 0],
});

function ClickToMove({ onChange }: { onChange: (p: LatLng) => void }) {
  useMapEvents({ click: (e) => onChange({ lat: e.latlng.lat, lng: e.latlng.lng }) });
  return null;
}

function FollowPosition({ pos }: { pos: LatLng | null }) {
  const map = useMap();
  useEffect(() => {
    if (pos) map.setView([pos.lat, pos.lng], Math.max(map.getZoom(), 15), { animate: true });
  }, [pos, map]);
  return null;
}

/** Bản đồ OpenStreetMap: chạm để đặt ghim, kéo ghim để chỉnh. */
export default function MapPicker({
  value,
  onChange,
}: {
  value: LatLng | null;
  onChange: (p: LatLng) => void;
}) {
  const center = value ?? FALLBACK;
  return (
    <MapContainer
      center={[center.lat, center.lng]}
      zoom={value ? 15 : 9}
      scrollWheelZoom={false}
      className="h-64 w-full rounded-xl"
      attributionControl
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        maxZoom={19}
      />
      <ClickToMove onChange={onChange} />
      <FollowPosition pos={value} />
      {value && (
        <Marker
          position={[value.lat, value.lng]}
          icon={pin}
          draggable
          eventHandlers={{
            dragend: (e) => {
              const ll = (e.target as L.Marker).getLatLng();
              onChange({ lat: ll.lat, lng: ll.lng });
            },
          }}
        />
      )}
    </MapContainer>
  );
}
