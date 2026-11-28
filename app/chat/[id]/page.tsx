import { ArrowLeftRight, ChevronLeft, Lock, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getSessionUser } from "@/lib/supabase/server";
import { formatManwon, remainingLabel } from "@/lib/format";
import { DEAL_TYPE_LABEL, type Listing } from "@/lib/types";
import ChatRoom, { type Message } from "./ChatRoom";
import { requestHandover } from "@/app/handovers/actions";
import SubmitButton from "@/components/SubmitButton";
import ListingStatusWatcher from "@/components/ListingStatusWatcher";

export default async function ChatRoomPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const [{ id }, { error }, { supabase, user }] = await Promise.all([params, searchParams, getSessionUser()]);
  if (!user) redirect(`/login?next=/chat/${id}`);

  const { data: conv } = await supabase
    .from("conversations")
    .select(
      "id, owner_id, seeker_id, listing:listings(*), owner:profiles!conversations_owner_id_fkey(nickname), seeker:profiles!conversations_seeker_id_fkey(nickname)",
    )
    .eq("id", id)
    .maybeSingle();
  if (!conv) notFound();

  const listing = conv.listing as unknown as Listing | null;
  const amOwner = conv.owner_id === user.id;
  const other = (amOwner ? conv.seeker : conv.owner) as unknown as { nickname: string } | null;

  // 메시지·교대 상태 조회와 '받은 메시지 읽음 처리'를 동시에 실행
  const [{ data: messages }, { data: handover }] = await Promise.all([
    supabase
      .from("messages")
      .select("id, sender_id, body, read_at, created_at")
      .eq("conversation_id", id)
      .order("created_at", { ascending: true })
      .limit(500),
    supabase
      .from("handovers")
      .select("id, status")
      .eq("listing_id", listing?.id ?? "")
      .eq("seeker_id", conv.seeker_id)
      .not("status", "in", "(completed,cancelled)")
      .maybeSingle(),
    supabase
      .from("messages")
      .update({ read_at: new Date().toISOString() })
      .eq("conversation_id", id)
      .neq("sender_id", user.id)
      .is("read_at", null),
  ]);

  // 이 대화 상대가 수락된 교대의 당사자인지 (requested 는 아직 잠금 전)
  const isActiveParty = !!handover && handover.status !== "requested";
  // 매물이 다른 사람과의 교대로 잠겨 있는지
  const lockedByOther = listing?.status === "matched" && !isActiveParty;

  return (
    <main className="flex h-[calc(100dvh-5rem)] flex-col">
      <header className="flex items-center gap-2 border-b bg-white p-3">
        <Link href="/chat" className="text-xl">
          <ChevronLeft className="h-6 w-6" aria-hidden />
        </Link>
        <p className="font-bold">{other?.nickname ?? "알 수 없음"}</p>
      </header>

      {listing && (
        <div className="space-y-2 border-b bg-white p-3">
          <Link href={`/listings/${listing.id}`} className="block">
            <p className="text-xs text-slate-500">
              {DEAL_TYPE_LABEL[listing.deal_type]} · {listing.address_public} · {remainingLabel(listing.lease_end_date)}
            </p>
            <p className="truncate text-sm font-bold">{listing.title}</p>
            <p className="text-sm font-extrabold text-brand-700">
              {formatManwon(listing.deposit)} / {formatManwon(listing.monthly_rent)}
            </p>
          </Link>
          {error && <p className="text-xs font-semibold text-red-600"><TriangleAlert className="mr-1 inline-block h-4 w-4 align-[-3px]" aria-hidden />{error}</p>}

          {lockedByOther && (
            <div className="rounded-xl bg-amber-50 p-3 text-xs font-semibold leading-relaxed text-amber-800">
              <Lock className="mr-1 inline-block h-4 w-4 align-[-3px]" aria-hidden />현재 다른 입주 희망자와 교대가 진행 중입니다.
              <span className="block font-normal">
                {amOwner
                  ? "진행 중인 교대가 취소되면 이 대화 상대도 다시 교대를 요청할 수 있어요."
                  : "진행 중인 교대가 취소되면 이 화면에서 바로 다시 요청할 수 있어요."}
              </span>
            </div>
          )}
          {listing.status === "closed" && !handover && (
            <p className="rounded-xl bg-slate-100 p-3 text-center text-xs text-slate-600">거래가 완료된 매물이에요.</p>
          )}

          {handover ? (
            <Link href={`/handovers/${handover.id}`} className="btn-outline w-full py-2">
              <ArrowLeftRight className="mr-1 inline-block h-4 w-4 align-[-3px]" aria-hidden />교대 진행 상황 보기
            </Link>
          ) : !amOwner && lockedByOther ? (
            <button type="button" disabled className="btn-primary w-full py-2">
              <Lock className="mr-1 inline-block h-4 w-4 align-[-3px]" aria-hidden />교대 요청하기 (잠김)
            </button>
          ) : (
            !amOwner &&
            listing.status === "active" && (
              <form action={requestHandover}>
                <input type="hidden" name="listingId" value={listing.id} />
                <input type="hidden" name="from" value={`/chat/${id}`} />
                <SubmitButton className="btn-primary w-full py-2"><ArrowLeftRight className="mr-1 inline-block h-4 w-4 align-[-3px]" aria-hidden />이 방으로 교대 요청하기</SubmitButton>
              </form>
            )
          )}
          {/* 다른 채팅방에서 교대가 성사·취소되면 이 화면도 즉시 갱신 */}
          <ListingStatusWatcher listingId={listing.id} status={listing.status} />
        </div>
      )}

      <ChatRoom
        conversationId={id}
        me={user.id}
        initial={(messages ?? []) as Message[]}
      />
    </main>
  );
}
