/** 시연 지역(대전권) 주요 대학교 좌표 프리셋 — 학교 주변 매물 필터에 사용 */
export interface University {
  id: string;
  name: string;
  /** 거리 배지 등에 쓰는 짧은 이름 */
  short: string;
  lat: number;
  lng: number;
}

export const UNIVERSITIES: University[] = [
  { id: "mokwon", name: "목원대학교", short: "목원대", lat: 36.3268, lng: 127.3387 },
  { id: "cnu", name: "충남대학교", short: "충남대", lat: 36.3688, lng: 127.3448 },
  { id: "pcu", name: "배재대학교", short: "배재대", lat: 36.3214, lng: 127.3663 },
  { id: "hanbat", name: "한밭대학교", short: "한밭대", lat: 36.351, lng: 127.3005 },
  { id: "kaist", name: "KAIST", short: "KAIST", lat: 36.3721, lng: 127.3604 },
  { id: "wsu", name: "우송대학교", short: "우송대", lat: 36.3375, lng: 127.4455 },
];

export function findUniversity(id?: string | null) {
  return UNIVERSITIES.find((u) => u.id === id) ?? null;
}

/** 반경 선택지 (m). "all" 은 거리 제한 없이 거리순 정렬만 */
export const RADIUS_OPTIONS = [
  { value: "500", label: "500m 이내", meters: 500 },
  { value: "1000", label: "1km 이내", meters: 1000 },
  { value: "2000", label: "2km 이내", meters: 2000 },
  { value: "all", label: "전체", meters: null },
] as const;

export const DEFAULT_RADIUS = "1000";

export function radiusMeters(value?: string | null): number | null {
  return RADIUS_OPTIONS.find((r) => r.value === value)?.meters ?? null;
}
