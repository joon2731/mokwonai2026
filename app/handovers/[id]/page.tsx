import { CalendarCheck, Check, ChevronLeft, CircleX, MapPin, MessageCircle, PartyPopper, Square, SquareCheck, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getSessionUser } from "@/lib/supabase/server";
import {
  CHECKLIST_LABEL,
  HANDOVER_STATUS_LABEL,
  HANDOVER_STEPS,
  NEXT_STEP,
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

/** 집주인 동의 증빙을 보여주는 단계 (집주인 연락 이후) / 올릴 수 있는 단계 */
const PROOF_VISIBLE: HandoverStatus[] = [
  "landlord_contacted",
  "landlord_approved",
  "contract_signed",
  "move_in_scheduled",
  "completed",
];
const PROOF_UPLOADABLE: HandoverStatus[] = ["landlord_contacted", "landlord_approved", "contract_signed"];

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
  const done = h.status === "completed" || h.status === "cancelled";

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
  const showProof = PROOF_VISIBLE.includes(h.status) || !!h.landlord_proof_path;

  const currentItems = (checklist ?? []).filter((c) => c.stage === h.status);
  const allChecked = currentItems.every((c) => c.owner_checked && c.seeker_checked);
  const next = NEXT_STEP[h.status];
  const canAdvance = !!next && (next.actor === "both" || next.actor === role);
  const curIdx = stepIndex(h.status);
  const hint = HANDOVER_STEPS.find((s) => s.status === h.status)?.hint;
  const nick = (uid: string | null) =>
    uid === h.owner_id ? h.owner?.nickname : uid === h.seeker_id ? h.seeker?.nickname : "시스템";

  return (
    <main className="space-y-4 p-4">
      <header className="flex items-center gap-2">
        <Link href="/handovers" className="text-xl">
          <ChevronLeft className="h-6 w-6" aria-hidden />
        </Link>
        <h1 className="text-xl font-extrabold">교대 진행</h1>
      </header>

      {error && <p className="card text-sm font-semibold text-red-600"><TriangleAlert className="mr-1 inline-block h-4 w-4 align-[-3px]" aria-hidden />{error}</p>}

      <section className="card space-y-1">
        <p className="text-xs text-slate-500">
          {h.listing ? DEAL_TYPE_LABEL[h.listing.deal_type] : ""} · 양도인 <b>{h.owner?.nickname}</b> → 입주자{" "}
          <b>{h.seeker?.nickname}</b>
        </p>
        {h.listing && (
          <Link href={`/listings/${h.listing.id}`} className="block truncate font-bold">
            {h.listing.title}
          </Link>
        )}
        {typeof addressDetail === "string" && addressDetail && (
          <p className="text-sm">
            <MapPin className="mr-1 inline-block h-4 w-4 align-[-3px]" aria-hidden />{h.listing?.address_public} <b>{addressDetail}</b>
          </p>
        )}
        {h.move_in_date && <p className="text-sm"><CalendarCheck className="mr-1 inline-block h-4 w-4 align-[-3px]" aria-hidden />입주 예정일: <b>{formatDate(h.move_in_date)}</b></p>}
        {conv && (
          <Link href={`/chat/${conv.id}`} className="inline-block pt-1 text-sm font-bold text-brand-600">
            <MessageCircle className="mr-1 inline-block h-4 w-4 align-[-3px]" aria-hidden />채팅방으로 가기
          </Link>
        )}
      </section>

      {/* 단계 표시 */}
      <section className="card">
        <ol className="space-y-0">
          {HANDOVER_STEPS.map((s, i) => {
            const state =
              h.status === "cancelled" ? "off" : i < curIdx ? "done" : i === curIdx ? "now" : "todo";
            return (
              <li key={s.status} className="flex gap-3">
                <div className="flex flex-col items-center">
                  <span
                    className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${
                      state === "done"
                        ? "bg-brand-600 text-white"
                        : state === "now"
                          ? "bg-brand-100 text-brand-700 ring-2 ring-brand-500"
                          : "bg-slate-100 text-slate-400"
                    }`}
                  >
                    {state === "done" ? <Check className="h-4 w-4" strokeWidth={3} aria-label="완료" /> : i + 1}
                  </span>
                  {i < HANDOVER_STEPS.length - 1 && (
                    <span className={`w-0.5 flex-1 ${state === "done" ? "bg-brand-500" : "bg-slate-200"}`} />
                  )}
                </div>
                <p
                  className={`pb-4 text-sm ${
                    state === "now" ? "font-extrabold text-brand-700" : state === "done" ? "font-semibold" : "text-slate-400"
                  }`}
                >
                  {s.label}
                </p>
              </li>
            );
          })}
        </ol>
        {h.status === "cancelled" && (
          <p className="rounded-xl bg-slate-100 p-3 text-sm">
            <CircleX className="mr-1 inline-block h-4 w-4 align-[-3px]" aria-hidden />취소된 교대예요. 사유: {h.cancelled_reason}
          </p>
        )}
      </section>

      {!done && (
        <section className="card space-y-3">
          <h2 className="font-bold">지금 할 일: {HANDOVER_STATUS_LABEL[h.status]}</h2>
          {hint && <p className="text-sm text-slate-600">{hint}</p>}
          {h.listing?.deal_type === "sublease" && h.status === "landlord_contacted" && (
            <p className="rounded-xl bg-amber-50 p-3 text-xs text-amber-800">
              <TriangleAlert className="mr-1 inline-block h-4 w-4 align-[-3px]" aria-hidden />전대는 <b>집주인의 서면 동의</b>가 필요해요. 동의서를 받아 사진으로 남겨 두고 채팅으로 공유하세요.
            </p>
          )}

          {currentItems.length > 0 && (
            <ul className="space-y-2">
              {currentItems.map((c) => {
                const mine = role === "owner" ? c.owner_checked : c.seeker_checked;
                const theirs = role === "owner" ? c.seeker_checked : c.owner_checked;
                return (
                  <li key={c.id} className="rounded-xl border border-slate-200 p-3">
                    <p className="text-sm font-semibold">{CHECKLIST_LABEL[c.item_key] ?? c.item_key}</p>
                    <div className="mt-2 flex items-center justify-between text-xs">
                      <form action={toggleChecklist}>
                        <input type="hidden" name="handoverId" value={h.id} />
                        <input type="hidden" name="itemId" value={c.id} />
                        <input type="hidden" name="checked" value={mine ? "0" : "1"} />
                        <SubmitButton
                          className={`badge cursor-pointer px-3 py-1 ${
                            mine ? "bg-brand-600 text-white" : "border border-slate-300 bg-white text-slate-600"
                          }`}
                          pendingText="…"
                        >
                          {mine ? <><SquareCheck className="mr-0.5 inline-block h-3.5 w-3.5 align-[-2px]" aria-hidden />나 확인함</> : <><Square className="mr-0.5 inline-block h-3.5 w-3.5 align-[-2px]" aria-hidden />나 확인하기</>}
                        </SubmitButton>
                      </form>
                      <span className={theirs ? "font-bold text-green-600" : "text-slate-400"}>
                        상대방 {theirs ? <><Check className="mr-0.5 inline-block h-3.5 w-3.5 align-[-2px]" aria-hidden />확인함</> : "확인 전"}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          {next && (
            <form action={advanceHandover} className="space-y-2">
              <input type="hidden" name="id" value={h.id} />
              <input type="hidden" name="to" value={next.to} />
              {next.to === "move_in_scheduled" && canAdvance && (
                <label className="block">
                  <span className="label">입주 날짜</span>
                  <input name="move_in_date" type="date" required min={toDateString(kstToday())} className="input" />
                </label>
              )}
              {canAdvance ? (
                <>
                  <input name="note" placeholder="메모 (선택)" maxLength={200} className="input" />
                  <SubmitButton className="btn-primary w-full" >
                    {next.button}
                  </SubmitButton>
                  {!allChecked && (
                    <p className="text-center text-xs text-slate-500">
                      체크리스트를 양쪽 모두 확인해야 다음 단계로 넘어갈 수 있어요.
                    </p>
                  )}
                </>
              ) : (
                <p className="rounded-xl bg-slate-50 p-3 text-center text-sm text-slate-500">
                  다음 단계는 {next.actor === "owner" ? "양도인" : "입주자"}이(가) 진행해요. 기다려 주세요 ⏳
                </p>
              )}
            </form>
          )}

          <details className="pt-2">
            <summary className="cursor-pointer text-sm text-slate-500">교대 취소하기</summary>
            <form action={advanceHandover} className="mt-2 space-y-2">
              <input type="hidden" name="id" value={h.id} />
              <input type="hidden" name="to" value="cancelled" />
              <input name="note" required maxLength={200} placeholder="취소 사유 (필수)" className="input" />
              <SubmitButton className="btn-danger w-full">취소하기</SubmitButton>
              <p className="text-xs text-slate-400">취소하면 매물이 다시 공개 상태로 돌아가요.</p>
            </form>
          </details>
        </section>
      )}

      {h.listing && showProof && (
        <LandlordProof
          handoverId={h.id}
          dealType={h.listing.deal_type}
          imageUrl={proofUrl}
          uploadedAt={h.landlord_proof_uploaded_at}
          uploaderName={h.landlord_proof_uploaded_by ? (nick(h.landlord_proof_uploaded_by) ?? null) : null}
          canUpload={PROOF_UPLOADABLE.includes(h.status)}
        />
      )}

      {h.listing && h.status !== "cancelled" && (
        <ProrationCalculator
          dealType={h.listing.deal_type}
          deposit={h.listing.deposit}
          monthlyRent={h.listing.monthly_rent}
          maintenanceFee={h.listing.maintenance_fee}
          moveInDate={h.move_in_date}
        />
      )}

      {h.status === "completed" && (
        <section className="card text-center">
          <PartyPopper className="mx-auto h-10 w-10 text-blue-600" aria-hidden />
          <p className="font-bold">교대가 완료됐어요!</p>
          <p className="text-sm text-slate-500">전입신고·확정일자를 꼭 받아 두세요.</p>
        </section>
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
