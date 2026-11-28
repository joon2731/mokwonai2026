// 교대 진행 상태 머신 정의.
// ⚠️ 실제 권한·전이 검사는 DB 함수 advance_handover (supabase/migrations) 에서 한다.
//    이 파일은 화면 표시용이며 DB 정의와 반드시 같게 유지할 것.

export type HandoverStatus =
  | "requested"
  | "accepted"
  | "landlord_contacted"
  | "landlord_approved"
  | "contract_signed"
  | "move_in_scheduled"
  | "completed"
  | "cancelled";

export type Actor = "owner" | "seeker" | "both";

export const HANDOVER_STEPS: {
  status: HandoverStatus;
  label: string;
  hint: string;
}[] = [
  { status: "requested", label: "교대 요청", hint: "입주 희망자가 교대를 요청했어요. 양도인이 수락하면 매물이 잠기고, 거래 유형에 맞는 체크리스트가 만들어져요." },
  { status: "accepted", label: "요청 수락", hint: "방에 함께 가서 시설물 상태를 확인한 뒤 집주인에게 연락해요." },
  { status: "landlord_contacted", label: "집주인 연락", hint: "집주인에게 양도/전대 동의를 받아요. 전대라면 동의서가 꼭 필요해요." },
  { status: "landlord_approved", label: "집주인 동의", hint: "계약서를 작성하고 서명해요. 양쪽 모두 확인해야 넘어가요." },
  { status: "contract_signed", label: "계약 체결", hint: "보증금·관리비·공과금 정산 방법을 정하고 입주 날짜를 확정해요." },
  { status: "move_in_scheduled", label: "입주 일정 확정", hint: "열쇠 인계, 공과금 명의 변경, 전입신고·확정일자를 마치면 완료!" },
  { status: "completed", label: "입주 완료", hint: "교대가 끝났어요. 매물은 거래 완료로 바뀌어요." },
];

export const HANDOVER_STATUS_LABEL: Record<HandoverStatus, string> = {
  ...(Object.fromEntries(HANDOVER_STEPS.map((s) => [s.status, s.label])) as Record<
    Exclude<HandoverStatus, "cancelled">,
    string
  >),
  cancelled: "취소됨",
};

/** 현재 상태 → 다음 상태와 그 단계를 진행할 수 있는 사람 */
export const NEXT_STEP: Partial<Record<HandoverStatus, { to: HandoverStatus; actor: Actor; button: string }>> = {
  requested: { to: "accepted", actor: "owner", button: "요청 수락하기" },
  accepted: { to: "landlord_contacted", actor: "owner", button: "집주인에게 연락했어요" },
  landlord_contacted: { to: "landlord_approved", actor: "owner", button: "집주인이 동의했어요" },
  landlord_approved: { to: "contract_signed", actor: "both", button: "계약을 체결했어요" },
  contract_signed: { to: "move_in_scheduled", actor: "both", button: "입주 날짜 확정하기" },
  move_in_scheduled: { to: "completed", actor: "seeker", button: "입주 완료!" },
};

/**
 * 체크리스트 항목 이름 (item_key → 표시 문구).
 * DB create_handover_checklist 함수(20261128120000_enhancement.sql)의 항목과 일치.
 * 교대 '수락' 시점에 거래 유형(승계/전대)에 맞춰 생성된다.
 */
export const CHECKLIST_LABEL: Record<string, string> = {
  // 공통
  facility_check: "시설물 파손 여부를 함께 확인했어요 (사진으로 남겨 두기)",
  bills_settlement: "관리비 및 공과금 정산 방법에 합의했어요",
  keys_handover: "열쇠·도어락 비밀번호를 인계했어요",
  move_in_report: "입주자가 전입신고 및 확정일자를 받았어요",
  // 계약 승계 전용
  landlord_transfer_consent: "집주인의 계약 승계 동의를 확인했어요",
  new_lease_contract: "집주인과 신규 임대차계약서를 작성했어요",
  // 전대 전용
  sublease_consent_doc: "집주인 전대 동의서를 서면으로 확보했어요",
  sublease_contract: "전대차 계약서를 작성했어요 (보증금 반환 조건 포함)",

  // ── 이전 버전 항목 (기존 데이터 표시용) ──
  room_checked: "방 상태를 직접 확인했어요 (방문 또는 영상통화)",
  landlord_consent: "집주인 동의를 받았어요 (전대라면 동의서 작성)",
  contract_signed: "계약서(또는 양도 동의서)에 서명했어요",
  deposit_plan: "보증금 정산 방법에 합의했어요",
  bills_plan: "관리비·공과금 정산 방법에 합의했어요",
  keys_handed: "열쇠·도어락 비밀번호를 인계했어요",
  utilities_transferred: "전기·가스·인터넷 명의 변경을 마쳤어요",
};

export function stepIndex(status: HandoverStatus) {
  return HANDOVER_STEPS.findIndex((s) => s.status === status);
}

/**
 * 단계별 체크리스트 계획 (DB create_handover_checklist 와 같은 규칙).
 * 실제 항목은 '요청 수락' 때 만들어지므로, 아직 만들어지기 전 단계의 "할 일 N개" 미리보기에 쓴다.
 */
export function plannedChecklist(status: HandoverStatus, dealType: "transfer" | "sublease"): string[] {
  switch (status) {
    case "accepted":
      return ["facility_check"];
    case "landlord_contacted":
      return [dealType === "transfer" ? "landlord_transfer_consent" : "sublease_consent_doc"];
    case "landlord_approved":
      return [dealType === "transfer" ? "new_lease_contract" : "sublease_contract"];
    case "contract_signed":
      return ["bills_settlement"];
    case "move_in_scheduled":
      return ["keys_handover", "move_in_report"];
    default:
      return [];
  }
}

/** 다음 단계로 넘기는 사람 표시 */
export const ACTOR_LABEL: Record<Actor, string> = {
  owner: "양도인이 진행",
  seeker: "입주자가 진행",
  both: "양쪽 누구나 진행",
};
