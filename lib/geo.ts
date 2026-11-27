/** 지구 반지름 (m) */
const EARTH_RADIUS_M = 6_371_000;

/** 두 좌표 사이 직선 거리 (m) — Haversine 공식 */
export function haversineMeters(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(h));
}

/** 실제 걷는 길은 직선보다 길다 → 직선거리 × 1.3 보정 */
export const WALK_DETOUR_FACTOR = 1.3;
/** 도보 평균 시속 4km */
export const WALK_SPEED_M_PER_MIN = 4000 / 60;

/** 직선 거리(m) → 도보 예상 시간(분, 올림, 최소 1분) */
export function walkMinutes(straightMeters: number) {
  return Math.max(1, Math.ceil((straightMeters * WALK_DETOUR_FACTOR) / WALK_SPEED_M_PER_MIN));
}

/** 650 → "650m", 1240 → "1.2km", 1000 → "1km" (10m 단위 반올림) */
export function formatDistance(meters: number) {
  if (meters < 1000) return `${Math.round(meters / 10) * 10}m`;
  return `${Number((meters / 1000).toFixed(1))}km`;
}

/** "목원대에서 약 650m (도보 10분)" */
export function distanceLabel(placeShort: string, meters: number) {
  return `${placeShort}에서 약 ${formatDistance(meters)} (도보 ${walkMinutes(meters)}분)`;
}
