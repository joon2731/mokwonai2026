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

/**
 * 한국 시간(Asia/Seoul) 기준 오늘 날짜 (자정).
 * 서버가 UTC(예: Vercel)여도, 한국 오전 0~9시에 날짜가 하루 어긋나지 않게 한다.
 */
export function kstToday() {
  const ymd = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul" }).format(new Date());
  return new Date(ymd + "T00:00:00");
}

/** 오늘(한국 시간) 기준 계약 만료까지 남은 개월 수 (내림) */
export function remainingMonths(leaseEnd: string, from = kstToday()) {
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

/** 카드 배지용 짧은 잔여 기간: "잔여 3개월", "잔여 1년 2개월", "잔여 1개월 미만" */
export function remainingBadge(leaseEnd: string) {
  return "잔여 " + remainingLabel(leaseEnd).replace(/ 남음$/, "");
}

/** 카드용 짧은 동네 주소: "대전 서구 탄방동" → "서구 탄방동" */
export function shortAddress(address: string) {
  const parts = address.trim().split(/\s+/);
  return parts.length > 2 ? parts.slice(-2).join(" ") : address;
}

/** YYYY-MM-DD 문자열에 개월 수를 더한 날짜 (YYYY-MM-DD) */
export function addMonths(months: number, from = kstToday()) {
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

/** 전용면적(㎡) → 평 (1평 = 3.3058㎡, 반올림). 면적이 없으면 null */
export function toPyeong(m2: number | null | undefined) {
  if (!m2 || m2 <= 0) return null;
  return Math.max(1, Math.round(m2 / 3.3058));
}

/** 카드용 방 종류 표시: "7평 오피스텔", "13평 투룸" (면적이 없으면 방 종류만) */
export function roomSizeLabel(roomType: string, m2: number | null | undefined) {
  const p = toPyeong(m2);
  const type = roomType.replace(/ 이상$/, ""); // "쓰리룸 이상" → "22평 쓰리룸"
  return p ? `${p}평 ${type}` : roomType;
}

/** 서버(Vercel 은 UTC)든 브라우저든 항상 한국 시간으로 표시 */
const KST = "Asia/Seoul";

export function formatDate(s: string) {
  // 날짜만 있는 값(YYYY-MM-DD)은 시간대 변환 없이 그대로 표시
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    const [y, m, d] = s.split("-").map(Number);
    return `${y}년 ${m}월 ${d}일`;
  }
  return new Date(s).toLocaleDateString("ko-KR", { year: "numeric", month: "long", day: "numeric", timeZone: KST });
}

export function formatDateTime(s: string) {
  return new Date(s).toLocaleString("ko-KR", {
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: KST,
  });
}

/**
 * 매물 사진 URL.
 * - 사용자가 올린 사진: 공개 버킷(listing-photos)의 저장 경로
 * - 시드(시연) 데이터의 샘플 사진: 외부 이미지 URL(https://...)을 그대로 사용
 */
export function photoUrl(path: string) {
  if (/^https?:\/\//.test(path)) return path;
  return `${SUPABASE_URL}/storage/v1/object/public/listing-photos/${path}`;
}

export function firstPhoto(photos?: { storage_path: string; sort_order: number }[]) {
  if (!photos?.length) return null;
  return [...photos].sort((a, b) => a.sort_order - b.sort_order)[0].storage_path;
}

/**
 * 직거래로 아끼는 중개수수료(복비) 추정 — 주택 임대차 법정 중개보수 상한 요율 기준, 만원 단위.
 * 환산보증금 = 보증금 + 월세 × 100 (만원)
 *  - 5천만 원 미만: 0.5% (한도 20만 원)
 *  - 5천만 ~ 1억 미만: 0.4% (한도 30만 원)
 *  - 1억 이상: 0.3%
 * 실제 수수료는 협의로 정해지므로 화면에는 "약"을 붙여 보여준다.
 */
export function calcSavedBrokerageFee(depositManwon: number, monthlyRentManwon: number) {
  const converted = depositManwon + monthlyRentManwon * 100;
  let fee: number;
  if (converted < 5000) fee = Math.min(converted * 0.005, 20);
  else if (converted < 10000) fee = Math.min(converted * 0.004, 30);
  else fee = converted * 0.003;
  return Math.round(fee);
}

/**
 * 계약 바통 타임라인 계산.
 * 이어받는 시점(입주 가능일이 미래면 그날, 아니면 오늘)부터 만료일까지가 '내 구간',
 * 표준 계약 기간(잔여 12개월 이하면 12개월, 넘으면 24개월) 중 그 앞은 '기존 세입자 거주 구간'으로 본다.
 */
export function batonTimeline(leaseEnd: string, availableFrom?: string | null) {
  const DAY = 86_400_000;
  const today = kstToday();
  const avail = availableFrom ? new Date(availableFrom + "T00:00:00") : today;
  const start = avail > today ? avail : today;
  const end = new Date(leaseEnd + "T00:00:00");
  const remainingDays = Math.max(0, Math.round((end.getTime() - start.getTime()) / DAY));
  const remainingMonthsExact = remainingDays / 30.44;
  const termMonths = remainingMonthsExact > 12 ? 24 : 12;
  const mineRatio = Math.min(1, remainingMonthsExact / termMonths);
  const [y, m, d] = leaseEnd.split("-");
  return {
    termMonths,
    remainingMonths: Math.floor(remainingMonthsExact),
    /** 0~1, 바 전체 중 '내가 이어받는 구간' 비율 */
    mineRatio,
    startDate: toDateString(start),
    endLabel: `${y}.${m}.${d}`,
  };
}
