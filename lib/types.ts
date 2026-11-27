export type DealType = "transfer" | "sublease";
export type ListingStatus =
  | "draft"
  | "pending_verification"
  | "active"
  | "matched"
  | "closed"
  | "hidden";
export type LandlordConsent = "agreed" | "not_yet";
export type VerificationStatus = "pending" | "approved" | "rejected";

export interface Listing {
  id: string;
  owner_id: string;
  deal_type: DealType;
  status: ListingStatus;
  verified: boolean;
  title: string;
  description: string;
  address_public: string;
  lat: number;
  lng: number;
  room_type: string;
  deposit: number; // 만원
  monthly_rent: number; // 만원
  maintenance_fee: number; // 만원
  lease_end_date: string; // YYYY-MM-DD
  available_from: string; // YYYY-MM-DD
  area_m2: number | null;
  floor: number | null;
  options: string[];
  landlord_consent: LandlordConsent;
  created_at: string;
  listing_photos?: { storage_path: string; sort_order: number }[];
}

export interface Profile {
  id: string;
  nickname: string;
  verified_at: string | null;
  role: "user" | "admin";
}

/** 실거주자 보호 정책: 계정당 동시에 활성화할 수 있는 매물 수 (DB 트리거 check_max_active_listings 와 일치) */
export const MAX_ACTIVE_LISTINGS = 2;
/** 활성 매물로 세는 상태 */
export const ACTIVE_LISTING_STATUSES: ListingStatus[] = ["pending_verification", "active", "matched"];
export const MAX_ACTIVE_LISTINGS_MESSAGE =
  "실거주자 보호 정책에 따라 계정당 최대 2개의 활성 매물만 등록할 수 있습니다.";

export const DEAL_TYPE_LABEL: Record<DealType, string> = {
  transfer: "계약 승계",
  sublease: "전대",
};

export const LISTING_STATUS_LABEL: Record<ListingStatus, string> = {
  draft: "작성 중 (인증 필요)",
  pending_verification: "인증 심사 중",
  active: "공개 중",
  matched: "교대 진행 중",
  closed: "거래 완료",
  hidden: "숨김",
};

export const ROOM_TYPES = ["원룸", "투룸", "쓰리룸 이상", "오피스텔", "기숙사형/고시원"];

export const ROOM_OPTIONS = [
  "에어컨",
  "냉장고",
  "세탁기",
  "인덕션/가스레인지",
  "전자레인지",
  "침대",
  "책상",
  "옷장",
  "인터넷/와이파이",
  "주차",
  "엘리베이터",
  "반려동물 가능",
];
