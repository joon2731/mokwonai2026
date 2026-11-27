import { SUPABASE_URL } from "./supabase/env";

/** 만원 단위 금액 → "1,000만" / "1억 2,000만" */
export function formatManwon(v: number) {
  if (v >= 10000) {
    const eok = Math.floor(v / 10000);
    const rest = v % 10000;
    return rest ? `${eok}억 ${rest.toLocaleString()}만` : `${eok}억`;
  }
  return `${v.toLocaleString()}만`;
}

/** 오늘 기준 계약 만료까지 남은 개월 수 (내림) */
export function remainingMonths(leaseEnd: string, from = new Date()) {
  const end = new Date(leaseEnd + "T00:00:00");
  let months = (end.getFullYear() - from.getFullYear()) * 12 + (end.getMonth() - from.getMonth());
  if (end.getDate() < from.getDate()) months -= 1;
  return Math.max(0, months);
}

export function remainingLabel(leaseEnd: string) {
  const m = remainingMonths(leaseEnd);
  if (m === 0) return "1개월 미만 남음";
  if (m < 12) return `${m}개월 남음`;
  const y = Math.floor(m / 12);
  const r = m % 12;
  return r ? `${y}년 ${r}개월 남음` : `${y}년 남음`;
}

/** YYYY-MM-DD 문자열에 개월 수를 더한 날짜 (YYYY-MM-DD) */
export function addMonths(months: number, from = new Date()) {
  const d = new Date(from);
  d.setMonth(d.getMonth() + months);
  return toDateString(d);
}

export function toDateString(d: Date) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function formatDate(s: string) {
  const d = new Date(s.length === 10 ? s + "T00:00:00" : s);
  return d.toLocaleDateString("ko-KR", { year: "numeric", month: "long", day: "numeric" });
}

export function formatDateTime(s: string) {
  return new Date(s).toLocaleString("ko-KR", {
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** 공개 버킷(listing-photos)에 있는 사진의 URL */
export function photoUrl(path: string) {
  return `${SUPABASE_URL}/storage/v1/object/public/listing-photos/${path}`;
}

export function firstPhoto(photos?: { storage_path: string; sort_order: number }[]) {
  if (!photos?.length) return null;
  return [...photos].sort((a, b) => a.sort_order - b.sort_order)[0].storage_path;
}
