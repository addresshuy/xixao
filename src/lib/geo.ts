export type Place = {
  lat: number | null;
  lng: number | null;
  commune: string | null;
  district: string | null;
};

/** Khoảng cách theo đường chim bay (km), công thức haversine. */
export function distanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6371;
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

const norm = (s: string | null) => (s ?? "").trim().toLowerCase();

/**
 * Sắp xếp theo độ gần: có GPS cả hai bên thì dùng km,
 * không thì ưu tiên cùng xã, rồi cùng huyện.
 * Trả về kèm `km` (nếu tính được) để hiển thị.
 */
export function rankByProximity<T extends Place>(viewer: Place, items: T[]) {
  return items
    .map((item, index) => {
      let km: number | null = null;
      if (viewer.lat != null && viewer.lng != null && item.lat != null && item.lng != null) {
        km = distanceKm({ lat: viewer.lat, lng: viewer.lng }, { lat: item.lat, lng: item.lng });
      }
      const sameCommune = norm(viewer.commune) !== "" && norm(viewer.commune) === norm(item.commune);
      const sameDistrict = norm(viewer.district) !== "" && norm(viewer.district) === norm(item.district);
      // Nhóm 0: có km; 1: cùng xã; 2: cùng huyện; 3: còn lại. Giữ thứ tự gốc trong nhóm.
      const tier = km != null ? 0 : sameCommune ? 1 : sameDistrict ? 2 : 3;
      return { item, km, sameCommune, tier, index };
    })
    .sort((a, b) => a.tier - b.tier || (a.km ?? 0) - (b.km ?? 0) || a.index - b.index);
}

export function formatDistance(km: number | null, sameCommune: boolean) {
  if (km != null) return km < 1 ? "Dưới 1 cây số" : `${String(Number(km.toFixed(km < 10 ? 1 : 0))).replace(".", ",")} cây số`;
  return sameCommune ? "Cùng xã" : null;
}

/** Đọc lat/lng từ form, bỏ qua giá trị không hợp lệ hoặc ngoài khu vực Việt Nam. */
export function readLatLng(formData: FormData) {
  const lat = Number.parseFloat(String(formData.get("lat") ?? ""));
  const lng = Number.parseFloat(String(formData.get("lng") ?? ""));
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (lat < 8 || lat > 24 || lng < 102 || lng > 110) return null;
  return { lat, lng };
}
