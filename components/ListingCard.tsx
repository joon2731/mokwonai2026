import Link from "next/link";
import { Armchair, Building2, Footprints, PiggyBank, ShieldCheck } from "lucide-react";
import type { Listing } from "@/lib/types";
import { DEAL_TYPE_LABEL, isHandoverItem } from "@/lib/types";
import BatonTimeline from "@/components/BatonTimeline";
import {
  calcSavedBrokerageFee,
  firstPhoto,
  formatManwon,
  photoUrl,
  remainingBadge,
  remainingMonths,
  roomSizeLabel,
  shortAddress,
} from "@/lib/format";

/**
 * 매물 카드. 정보 우선순위:
 * 1) 보증금/월세 + 잔여 기간 배지  2) 제목  3) 방 종류·동네·학교 거리
 * 그리고 방 교대 특화 정보: 복비 절약 배지, 살림 인계 배지, 계약 바통 미니 타임라인
 */
export default function ListingCard({
  listing,
  distanceLabel,
}: {
  listing: Listing;
  /** 학교 주변 필터 사용 시: "목원대에서 약 650m (도보 13분)" */
  distanceLabel?: string;
}) {
  const photo = firstPhoto(listing.listing_photos);
  // 남은 기간이 길수록 안정적인 매물 → 6개월 이상은 에메랄드, 그 미만은 파랑
  const longLease = remainingMonths(listing.lease_end_date) >= 6;
  const savedFee = calcSavedBrokerageFee(listing.deposit, listing.monthly_rent);
  const handoverCount = (listing.options ?? []).filter(isHandoverItem).length;

  return (
    <Link
      href={`/listings/${listing.id}`}
      className="card flex gap-3 p-3 transition hover:border-slate-300 hover:shadow-sm"
    >
      <div className="relative h-[88px] w-[88px] shrink-0 overflow-hidden rounded-xl bg-slate-100">
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photoUrl(photo)} alt="" loading="lazy" className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full items-center justify-center text-slate-300">
            <Building2 className="h-9 w-9" strokeWidth={1.5} aria-hidden />
          </div>
        )}
        {listing.verified && (
          <span
            className="absolute left-1 top-1 inline-flex items-center gap-0.5 rounded-full bg-white/95 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700 shadow-xs"
            title="실거주 인증 매물"
          >
            <ShieldCheck className="h-3 w-3" aria-hidden />
            인증
          </span>
        )}
      </div>

      <div className="flex min-w-0 flex-1 flex-col justify-center gap-0.5">
        {/* 1순위: 가격 + 잔여 기간 */}
        <div className="flex items-center justify-between gap-2">
          <p className="truncate text-base font-bold text-slate-900">
            {formatManwon(listing.deposit)} / 월 {formatManwon(listing.monthly_rent)}
          </p>
          <span
            className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold ${
              longLease ? "bg-emerald-50 text-emerald-700" : "bg-blue-50 text-blue-700"
            }`}
          >
            {remainingBadge(listing.lease_end_date)}
          </span>
        </div>

        {/* 2순위: 제목 */}
        <p className="line-clamp-1 text-sm font-medium text-slate-800">{listing.title}</p>

        {/* 3순위: 방 종류 · 동네 */}
        <p className="truncate text-xs text-slate-500">
          {roomSizeLabel(listing.room_type, listing.area_m2)} · {shortAddress(listing.address_public)}
        </p>

        <div className="mt-1 flex flex-wrap items-center gap-1">
          <span
            className={`rounded-md px-1.5 py-0.5 text-[11px] font-semibold ${
              listing.deal_type === "transfer" ? "bg-slate-100 text-slate-600" : "bg-amber-50 text-amber-700"
            }`}
          >
            {DEAL_TYPE_LABEL[listing.deal_type]}
          </span>
          {savedFee > 0 && (
            <span className="inline-flex items-center gap-0.5 rounded-md bg-emerald-50 px-1.5 py-0.5 text-[11px] font-bold text-emerald-700">
              <PiggyBank className="h-3 w-3" aria-hidden />
              복비 약 {savedFee}만 원 절약
            </span>
          )}
          {handoverCount > 0 && (
            <span className="inline-flex items-center gap-0.5 rounded-md bg-violet-50 px-1.5 py-0.5 text-[11px] font-bold text-violet-700">
              <Armchair className="h-3 w-3" aria-hidden />
              살림 무상 인계
            </span>
          )}
          {listing.status === "matched" && (
            <span className="rounded-md bg-slate-900 px-1.5 py-0.5 text-[11px] font-semibold text-white">교대 진행 중</span>
          )}
          {distanceLabel && (
            <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-blue-700">
              <Footprints className="h-3 w-3" aria-hidden />
              {distanceLabel}
            </span>
          )}
        </div>

        {/* 계약 바통 미니 타임라인: 회색 = 기존 세입자가 산 기간, 색 = 내가 이어받는 기간 */}
        <BatonTimeline leaseEnd={listing.lease_end_date} availableFrom={listing.available_from} dealType={listing.deal_type} />
      </div>
    </Link>
  );
}
