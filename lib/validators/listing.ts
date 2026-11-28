import { z } from "zod";
import { HANDOVER_ITEMS, ROOM_OPTIONS, ROOM_TYPES } from "@/lib/types";
import { kstToday } from "@/lib/format";

const AVAILABLE_BEFORE_END_MESSAGE = "입주 가능일은 계약 만료일보다 이전이어야 해요.";

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "날짜를 선택해 주세요");
const manwon = z.coerce.number().int("정수로 입력해 주세요").min(0, "0 이상이어야 해요").max(1_000_000);
const optionalNumber = z.preprocess(
  (v) => (v === "" || v === null || v === undefined ? null : v),
  z.coerce.number().nullable(),
);

export const listingSchema = z
  .object({
    deal_type: z.enum(["transfer", "sublease"], { message: "거래 유형을 골라 주세요" }),
    title: z.string().trim().min(2, "제목은 2자 이상").max(80, "제목은 80자 이하"),
    description: z.string().trim().max(3000).default(""),
    address_public: z.string().trim().min(2, "동네(동 단위)를 입력해 주세요").max(60),
    address_detail: z.string().trim().max(120).default(""),
    lat: z.coerce.number().min(33, "지도에서 위치를 찍어 주세요").max(39, "지도에서 위치를 찍어 주세요"),
    lng: z.coerce.number().min(124, "지도에서 위치를 찍어 주세요").max(132, "지도에서 위치를 찍어 주세요"),
    room_type: z.enum(ROOM_TYPES as [string, ...string[]], { message: "방 종류를 골라 주세요" }),
    deposit: manwon,
    monthly_rent: manwon,
    maintenance_fee: manwon.default(0),
    lease_end_date: date,
    available_from: date,
    area_m2: optionalNumber.refine((v) => v === null || (v > 0 && v < 1000), "면적을 확인해 주세요"),
    floor: optionalNumber.refine((v) => v === null || (Number.isInteger(v) && v > -5 && v < 100), "층을 확인해 주세요"),
    options: z.array(z.enum([...ROOM_OPTIONS, ...HANDOVER_ITEMS] as [string, ...string[]])).default([]),
    landlord_consent: z.enum(["agreed", "not_yet"]),
  })
  .refine((v) => v.available_from < v.lease_end_date, {
    message: AVAILABLE_BEFORE_END_MESSAGE,
    path: ["available_from"],
  });

export type ListingInput = z.infer<typeof listingSchema>;

/** 입주 가능일 ≥ 계약 만료일이면 오류 메시지, 아니면 null (폼에서 실시간 표시용) */
export function scheduleError(availableFrom: string, leaseEnd: string) {
  if (!availableFrom || !leaseEnd) return null;
  return availableFrom < leaseEnd ? null : AVAILABLE_BEFORE_END_MESSAGE;
}

/** 오늘(한국 시간)부터 계약 만료일까지 남은 일수 */
export function daysUntil(leaseEnd: string) {
  const end = new Date(leaseEnd + "T00:00:00").getTime();
  return Math.round((end - kstToday().getTime()) / 86_400_000);
}

export const SHORT_LEASE_DAYS = 30;
export const SHORT_LEASE_MESSAGE =
  "잔여 계약 기간이 1개월 미만입니다. 단기 전대/승계 여부를 다시 확인해 주세요.";
