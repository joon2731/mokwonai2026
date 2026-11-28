import Link from "next/link";
import type { Listing } from "@/lib/types";
import { DEAL_TYPE_LABEL } from "@/lib/types";
import { firstPhoto, formatManwon, photoUrl, remainingLabel, roomSizeLabel } from "@/lib/format";

export default function ListingCard({
  listing,
  distanceLabel,
}: {
  listing: Listing;
  /** 학교 주변 필터 사용 시: "목원대에서 약 650m (도보 13분)" */
  distanceLabel?: string;
}) {
  const photo = firstPhoto(listing.listing_photos);
  return (
    <Link href={`/listings/${listing.id}`} className="card flex gap-3 p-3 transition hover:shadow-md">
      <div className="h-24 w-24 shrink-0 overflow-hidden rounded-xl bg-gray-100">
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photoUrl(photo)} alt="" className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full items-center justify-center text-3xl">🏠</div>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <div className="mb-1 flex flex-wrap gap-1">
          <span
            className={`badge ${
              listing.deal_type === "transfer" ? "bg-brand-50 text-brand-700" : "bg-amber-50 text-amber-700"
            }`}
          >
            {DEAL_TYPE_LABEL[listing.deal_type]}
          </span>
          {listing.verified && <span className="badge bg-green-50 text-green-700">✔ 실거주 인증</span>}
          {listing.status === "matched" && <span className="badge bg-gray-100 text-gray-600">교대 진행 중</span>}
        </div>
        <p className="truncate font-bold">{listing.title}</p>
        <p className="text-sm font-extrabold text-brand-700">
          보증금 {formatManwon(listing.deposit)} / 월 {formatManwon(listing.monthly_rent)}
        </p>
        <p className="truncate text-xs text-gray-500">
          {roomSizeLabel(listing.room_type, listing.area_m2)} · {listing.address_public} · {remainingLabel(listing.lease_end_date)}
        </p>
        {distanceLabel && (
          <p className="mt-1 inline-flex items-center gap-1 rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-bold text-brand-700">
            🚶 {distanceLabel}
          </p>
        )}
      </div>
    </Link>
  );
}
