import {
  CalendarCheck,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleX,
  Clock,
  MapPin,
  MessageCircle,
  PartyPopper,
  Square,
  SquareCheck,
  TriangleAlert,
} from "lucide-react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getSessionUser } from "@/lib/supabase/server";
import {
  ACTOR_LABEL,
  CHECKLIST_LABEL,
  HANDOVER_STATUS_LABEL,
  HANDOVER_STEPS,
  NEXT_STEP,
  plannedChecklist,
  stepIndex,
  type HandoverStatus,
} from "@/lib/handover";
import { formatDate, formatDateTime, kstToday, toDateString } from "@/lib/format";
import { DEAL_TYPE_LABEL, type DealType } from "@/lib/types";
import SubmitButton from "@/components/SubmitButton";
import ProrationCalculator from "@/components/ProrationCalculator";
import LandlordProof from "@/components/handover/LandlordProof";
import { advanceHandover, toggleChecklist } from "../actions";

type Handover = {
  id: string;
  status: HandoverStatus;
  owner_id: string;
  seeker_id: string;
  move_in_date: string | null;
  cancelled_reason: string | null;
  listing: {
    id: string;
    title: string;
    deal_type: DealType;
    address_public: string;
    deposit: number;
    monthly_rent: number;
    maintenance_fee: number;
  } | null;
  owner: { nickname: string } | null;
  seeker: { nickname: string } | null;
  landlord_proof_path: string | null;
  landlord_proof_uploaded_at: string | null;
  landlord_proof_uploaded_by: string | null;
};

type ChecklistRow = { id: string; stage: string; item_key: string; owner_checked: boolean; seeker_checked: boolean };

/** 집주인 동의 증빙을 보여주는 단계 (집주인 연락 이후) / 올릴 수 있는 단계 */
const PROOF_VISIBLE: HandoverStatus[] = [
  "landlord_contacted",
  "landlord_approved",
  "contract_signed",
  "move_in_scheduled",
  "completed",
];
const PROOF_UPLOADABLE: HandoverStatus[] = ["landlord_contacted", "landlord_approved", "contract_signed"];

const ICON = "mr-1 inline-block h-4 w-4 align-[-3px]";

export default async function HandoverDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const [{ id }, { error }, { supabase, user }] = await Promise.all([params, searchParams, getSessionUser()]);
  if (!user) redirect(`/login?next=/handovers/${id}`);

  const { data } = await supabase
    .from("handovers")
    .select(
      "id, status, owner_id, seeker_id, move_in_date, cancelled_reason, landlord_proof_path, landlord_proof_uploaded_at, landlord_proof_uploaded_by, listing:listings(id, title, deal_type, address_public, deposit, monthly_rent, maintenance_fee), owner:profiles!handovers_owner_id_fkey(nickname), seeker:profiles!handovers_seeker_id_fkey(nickname)",
    )
    .eq("id", id)
    .maybeSingle();
  if (!data) notFound();
  const h = data as unknown as Handover;
  const role = h.owner_id === user.id ? "owner" : "seeker";
  const cancelled = h.status === "cancelled";
  const completed = h.status === "completed";
  const dealType: DealType = h.listing?.deal_type ?? "transfer";

  // 체크리스트·타임라인·상세 주소·대화방·증빙 서명 URL 을 한 번에 조회
  // (집주인 동의 증빙은 비공개 버킷이라 10분짜리 서명 URL 로만 보여준다)
  const [{ data: checklist }, { data: events }, { data: addressDetail }, { data: conv }, { data: proof }] =
    await Promise.all([
      supabase
        .from("handover_checklist")
        .select("id, stage, item_key, owner_checked, seeker_checked")
        .eq("handover_id", id),
      supabase
        .from("handover_events")
        .select("id, actor_id, from_status, to_status, note, created_at")
        .eq("handover_id", id)
        .order("created_at", { ascending: false }),
      h.listing
        ? supabase.rpc("get_listing_detail_address", { p_listing: h.listing.id })
        : Promise.resolve({ data: null }),
      supabase
        .from("conversations")
        .select("id")
        .eq("listing_id", h.listing?.id ?? "")
        .eq("seeker_id", h.seeker_id)
        .maybeSingle(),
      h.landlord_proof_path
        ? supabase.storage.from("handover-proofs").createSignedUrl(h.landlord_proof_path, 600)
        : Promise.resolve({ data: null }),
    ]);
  const proofUrl = proof?.signedUrl ?? null;
  const rows = (checklist ?? []) as ChecklistRow[];

  const curIdx = stepIndex(h.status); // 취소면 -1
  const totalSteps = HANDOVER_STEPS.length;
  // 진행률: 완료면 7/7, 진행 중이면 현재 단계 번호
  const stepNo = completed ? totalSteps : curIdx + 1;
  const progressPct = cancelled ? 0 : Math.round((stepNo / totalSteps) * 100);

  const currentItems = rows.filter((c) => c.stage === h.status);
  const bothDone = currentItems.filter((c) => c.owner_checked && c.seeker_checked).length;
  const allChecked = bothDone === currentItems.length;
  const next = NEXT_STEP[h.status];
  const canAdvance = !!next && (next.actor === "both" || next.actor === role);
  const hint = HANDOVER_STEPS.find((s) => s.status === h.status)?.hint;
  const nick = (uid: string | null) =>
    uid === h.owner_id ? h.owner?.nickname : uid === h.seeker_id ? h.seeker?.nickname : "시스템";

  // 단계 i 는 다음 단계로 넘어간 이벤트 시각에 '완료'된다
  const doneAt = (i: number) => {
    const to = HANDOVER_STEPS[i + 1]?.status;
    return (events ?? []).find((e) => e.to_status === to)?.created_at ?? null;
  };
  // 아직 오지 않은 단계의 할 일 수 (만들어진 항목이 있으면 그것, 없으면 계획)
  const todoCount = (status: HandoverStatus) => {
    const made = rows.filter((c) => c.stage === status).length;
    return made || plannedChecklist(status, dealType).length;
  };

  // 지금 단계 안내 문구
  const myPending = currentItems.some((c) => !(role === "owner" ? c.owner_checked : c.seeker_checked));
  const turnMessage = !next
    ? null
    : !allChecked
      ? myPending
        ? "체크리스트 항목을 확인해 주세요. 양쪽 모두 확인해야 다음 단계로 넘어가요."
        : "내 확인은 끝났어요. 상대방 확인을 기다리고 있어요."
      : canAdvance
        ? "준비가 끝났어요. 다음 단계로 넘어갈 수 있어요."
        : `다음 단계는 ${next.actor === "owner" ? "양도인이" : "입주자가"} 진행해요. 기다려 주세요.`;

  const proofInline = !!h.listing && PROOF_UPLOADABLE.includes(h.status);
  const proofStandalone = !!h.listing && !proofInline && (PROOF_VISIBLE.includes(h.status) || !!h.landlord_proof_path);

  return (
    <main className="space-y-4 p-4">
      <header className="flex items-center gap-2">
        <Link href="/handovers" aria-label="교대 목록으로">
          <ChevronLeft className="h-6 w-6" aria-hidden />
        </Link>
        <h1 className="text-xl font-extrabold">교대 진행</h1>
      </header>

      {error && (
        <p className="card text-sm font-semibold text-red-600">
          <TriangleAlert className={ICON} aria-hidden />
          {error}
        </p>
      )}

      {/* 요약 헤더 */}
      <section className="card space-y-1.5">
        <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
          <span
            className={`rounded-md px-1.5 py-0.5 font-bold ${
              dealType === "transfer" ? "bg-blue-50 text-blue-700" : "bg-amber-50 text-amber-700"
            }`}
          >
            {DEAL_TYPE_LABEL[dealType]}
          </span>
          <span>
            양도인 <b className="text-slate-700">{h.owner?.nickname}</b> → 입주자{" "}
            <b className="text-slate-700">{h.seeker?.nickname}</b>
          </span>
        </div>
        {h.listing && (
          <Link href={`/listings/${h.listing.id}`} className="block truncate font-bold text-slate-900">
            {h.listing.title}
          </Link>
        )}
        {typeof addressDetail === "string" && addressDetail && (
          <p className="text-sm text-slate-600">
            <MapPin className={ICON} aria-hidden />
            {h.listing?.address_public} <b>{addressDetail}</b>
          </p>
        )}
        {h.move_in_date && (
          <p className="text-sm text-slate-600">
            <CalendarCheck className={ICON} aria-hidden />
            입주 예정일 <b>{formatDate(h.move_in_date)}</b>
          </p>
        )}
        {conv && (
          <Link href={`/chat/${conv.id}`} className="inline-flex items-center pt-0.5 text-sm font-bold text-blue-600">
            <MessageCircle className={ICON} aria-hidden />
            채팅방으로 가기
          </Link>
        )}
      </section>

      {/* 단계 타임라인 + 현재 단계 할 일 */}
      <section className="card space-y-4">
        {/* ① 전체 진행률 */}
        <div className="space-y-1.5">
          <div className="flex items-baseline justify-between">
            <h2 className="font-bold">진행 단계</h2>
            <span className="text-xs font-semibold text-slate-500">
              {cancelled ? "취소됨" : `${stepNo} / ${totalSteps} 단계`}
            </span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-valuemin={0} aria-valuemax={totalSteps} aria-valuenow={cancelled ? 0 : stepNo}>
            <div className="h-full rounded-full bg-blue-600 transition-all" style={{ width: `${progressPct}%` }} />
          </div>
        </div>

        {cancelled && (
          <p className="rounded-xl bg-slate-100 p-3 text-sm text-slate-700">
            <CircleX className={ICON} aria-hidden />
            취소된 교대예요. 사유: {h.cancelled_reason}
          </p>
        )}

        {/* ② 세로 스텝퍼 */}
        <ol>
          {HANDOVER_STEPS.map((s, i) => {
            const state = cancelled
              ? "off"
              : i < curIdx || completed
                ? "done"
                : i === curIdx
                  ? "now"
                  : "todo";
            const isLast = i === totalSteps - 1;
            const stepNext = NEXT_STEP[s.status];
            const n = todoCount(s.status);
            const finishedAt = state === "done" ? doneAt(i) : null;

            return (
              <li key={s.status} className="flex gap-3">
                {/* 왼쪽: 번호 원 + 연결선 */}
                <div className="flex flex-col items-center">
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                      state === "done"
                        ? "bg-blue-600 text-white"
                        : state === "now"
                          ? "bg-white text-blue-700 ring-2 ring-blue-600"
                          : "bg-slate-100 text-slate-400"
                    }`}
                  >
                    {state === "done" ? <Check className="h-4 w-4" strokeWidth={3} aria-label="완료" /> : i + 1}
                  </span>
                  {!isLast && (
                    <span className={`my-1 w-0.5 flex-1 rounded-full ${state === "done" ? "bg-blue-600" : "bg-slate-200"}`} />
                  )}
                </div>

                {/* 오른쪽: 단계 이름 + 요약 / 현재 단계면 할 일 카드 */}
                <div className={`min-w-0 flex-1 ${isLast ? "" : "pb-4"}`}>
                  <div className="flex min-h-7 flex-wrap items-center gap-x-2 gap-y-0.5">
                    <p
                      className={`text-sm ${
                        state === "now"
                          ? "font-extrabold text-slate-900"
                          : state === "done"
                            ? "font-semibold text-slate-700"
                            : "text-slate-400"
                      }`}
                    >
                      {s.label}
                    </p>
                    {state === "now" && !completed && (
                      <span className="rounded-full bg-blue-600 px-2 py-0.5 text-[10px] font-bold text-white">진행 중</span>
                    )}
                  </div>

                  {/* 완료 / 예정 단계 요약 */}
                  {state === "done" && (
                    <p className="text-xs text-slate-400">완료{finishedAt ? ` · ${formatDateTime(finishedAt)}` : ""}</p>
                  )}
                  {(state === "todo" || state === "off") && stepNext && (
                    <p className="text-xs text-slate-400">
                      {n > 0 ? `할 일 ${n}개 · 양측 확인 필요 · ` : ""}
                      {ACTOR_LABEL[stepNext.actor]}
                    </p>
                  )}

                  {/* 현재 단계: 이번 단계 할 일 카드 */}
                  {state === "now" && !completed && (
                    <div className="mt-2 space-y-3 rounded-2xl border-2 border-blue-600/80 bg-blue-50/40 p-3">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-bold text-blue-800">이번 단계 할 일</p>
                        {currentItems.length > 0 && (
                          <span
                            className={`inline-flex shrink-0 items-center gap-0.5 rounded-full px-2 py-0.5 text-[11px] font-bold ${
                              allChecked ? "bg-emerald-600 text-white" : "bg-white text-slate-600 ring-1 ring-slate-200"
                            }`}
                          >
                            <Check className="h-3 w-3" strokeWidth={3} aria-hidden />
                            {bothDone} / {currentItems.length}
                          </span>
                        )}
                      </div>
                      {hint && <p className="text-xs leading-relaxed text-slate-600">{hint}</p>}

                      {dealType === "sublease" && h.status === "landlord_contacted" && (
                        <p className="rounded-xl bg-amber-50 p-2.5 text-xs text-amber-800">
                          <TriangleAlert className={ICON} aria-hidden />
                          전대는 <b>집주인의 서면 동의</b>가 필요해요. 동의서를 받아 아래에 사진으로 올려 두세요.
                        </p>
                      )}

                      {/* 체크리스트 (양쪽 모두 확인해야 완료) */}
                      {currentItems.length > 0 && (
                        <ul className="space-y-2">
                          {currentItems.map((c) => {
                            const mine = role === "owner" ? c.owner_checked : c.seeker_checked;
                            const theirs = role === "owner" ? c.seeker_checked : c.owner_checked;
                            return (
                              <li key={c.id} className="rounded-xl border border-slate-200 bg-white p-3">
                                <p className="text-sm font-semibold text-slate-800">{CHECKLIST_LABEL[c.item_key] ?? c.item_key}</p>
                                <div className="mt-2 flex items-center justify-between gap-2 text-xs">
                                  <form action={toggleChecklist}>
                                    <input type="hidden" name="handoverId" value={h.id} />
                                    <input type="hidden" name="itemId" value={c.id} />
                                    <input type="hidden" name="checked" value={mine ? "0" : "1"} />
                                    <SubmitButton
                                      className={`inline-flex cursor-pointer items-center gap-1 rounded-full px-3 py-1 font-semibold ${
                                        mine ? "bg-blue-600 text-white" : "bg-slate-100 text-slate-600"
                                      }`}
                                      pendingText="…"
                                    >
                                      {mine ? (
                                        <>
                                          <SquareCheck className="h-3.5 w-3.5" aria-hidden />나 확인함
                                        </>
                                      ) : (
                                        <>
                                          <Square className="h-3.5 w-3.5" aria-hidden />나 확인하기
                                        </>
                                      )}
                                    </SubmitButton>
                                  </form>
                                  <span
                                    className={`inline-flex items-center gap-0.5 ${theirs ? "font-bold text-emerald-600" : "text-slate-400"}`}
                                  >
                                    상대방 {theirs ? <><Check className="h-3.5 w-3.5" aria-hidden />확인함</> : "확인 전"}
                                  </span>
                                </div>
                              </li>
                            );
                          })}
                        </ul>
                      )}

                      {/* 집주인 동의 증빙 (집주인 연락 ~ 계약 체결 단계) */}
                      {proofInline && h.listing && (
                        <LandlordProof
                          embedded
                          handoverId={h.id}
                          dealType={dealType}
                          imageUrl={proofUrl}
                          uploadedAt={h.landlord_proof_uploaded_at}
                          uploaderName={h.landlord_proof_uploaded_by ? (nick(h.landlord_proof_uploaded_by) ?? null) : null}
                          canUpload
                        />
                      )}

                      {/* 차례 안내 + 다음 단계 액션 */}
                      {turnMessage && (
                        <p
                          className={`flex items-start gap-1.5 rounded-xl px-3 py-2 text-xs ${
                            allChecked && canAdvance ? "bg-emerald-50 text-emerald-800" : "bg-white text-slate-600"
                          }`}
                        >
                          <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
                          {turnMessage}
                        </p>
                      )}
                      {next && canAdvance && (
                        <form action={advanceHandover} className="space-y-2">
                          <input type="hidden" name="id" value={h.id} />
                          <input type="hidden" name="to" value={next.to} />
                          {next.to === "move_in_scheduled" && (
                            <label className="block">
                              <span className="label">입주 날짜</span>
                              <input
                                name="move_in_date"
                                type="date"
                                required
                                min={toDateString(kstToday())}
                                className="input"
                              />
                            </label>
                          )}
                          <input name="note" placeholder="메모 (선택)" maxLength={200} className="input" />
                          <SubmitButton className="btn-primary w-full">
                            {next.button}
                            <ChevronRight className="h-4 w-4" aria-hidden />
                          </SubmitButton>
                        </form>
                      )}
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ol>

        {completed && (
          <div className="rounded-2xl bg-blue-50 p-4 text-center">
            <PartyPopper className="mx-auto h-9 w-9 text-blue-600" aria-hidden />
            <p className="mt-1 font-bold">교대가 완료됐어요!</p>
            <p className="text-sm text-slate-500">전입신고·확정일자를 꼭 받아 두세요.</p>
          </div>
        )}

        {/* 교대 취소 (진행 중일 때만) */}
        {!cancelled && !completed && (
          <details className="border-t border-slate-100 pt-3">
            <summary className="cursor-pointer text-sm text-slate-500">교대 취소하기</summary>
            <form action={advanceHandover} className="mt-2 space-y-2">
              <input type="hidden" name="id" value={h.id} />
              <input type="hidden" name="to" value="cancelled" />
              <input name="note" required maxLength={200} placeholder="취소 사유 (필수)" className="input" />
              <SubmitButton className="btn-danger w-full">취소하기</SubmitButton>
              <p className="text-xs text-slate-400">취소하면 매물이 다시 공개 상태로 돌아가요.</p>
            </form>
          </details>
        )}
      </section>

      {/* 증빙 열람 (입주 일정 확정 이후 / 취소 등 업로드 단계가 아닐 때) */}
      {proofStandalone && h.listing && (
        <LandlordProof
          handoverId={h.id}
          dealType={dealType}
          imageUrl={proofUrl}
          uploadedAt={h.landlord_proof_uploaded_at}
          uploaderName={h.landlord_proof_uploaded_by ? (nick(h.landlord_proof_uploaded_by) ?? null) : null}
          canUpload={false}
        />
      )}

      {h.listing && !cancelled && (
        <ProrationCalculator
          dealType={dealType}
          deposit={h.listing.deposit}
          monthlyRent={h.listing.monthly_rent}
          maintenanceFee={h.listing.maintenance_fee}
          moveInDate={h.move_in_date}
        />
      )}

      <section className="card space-y-2">
        <h2 className="font-bold">진행 기록</h2>
        <ul className="space-y-2">
          {(events ?? []).map((e) => (
            <li key={e.id} className="text-sm">
              <span className="text-xs text-slate-400">{formatDateTime(e.created_at)}</span>{" "}
              <b>{nick(e.actor_id)}</b>: {HANDOVER_STATUS_LABEL[e.to_status as HandoverStatus]}
              {e.note && <span className="block pl-2 text-xs text-slate-500">“{e.note}”</span>}
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
