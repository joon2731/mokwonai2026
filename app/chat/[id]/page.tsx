import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getSessionProfile } from "@/lib/supabase/server";
import { formatManwon, remainingLabel } from "@/lib/format";
import { DEAL_TYPE_LABEL, type Listing } from "@/lib/types";
import ChatRoom, { type Message } from "./ChatRoom";
import { requestHandover } from "@/app/handovers/actions";
import SubmitButton from "@/components/SubmitButton";

export default async function ChatRoomPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { id } = await params;
  const { error } = await searchParams;
  const { supabase, user } = await getSessionProfile();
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
  ]);

  // 받은 메시지 읽음 처리
  await supabase
    .from("messages")
    .update({ read_at: new Date().toISOString() })
    .eq("conversation_id", id)
    .neq("sender_id", user.id)
    .is("read_at", null);

  return (
    <main className="flex h-[calc(100dvh-5rem)] flex-col">
      <header className="flex items-center gap-2 border-b bg-white p-3">
        <Link href="/chat" className="text-xl">
          ←
        </Link>
        <p className="font-bold">{other?.nickname ?? "알 수 없음"}</p>
      </header>

      {listing && (
        <div className="space-y-2 border-b bg-white p-3">
          <Link href={`/listings/${listing.id}`} className="block">
            <p className="text-xs text-gray-500">
              {DEAL_TYPE_LABEL[listing.deal_type]} · {listing.address_public} · {remainingLabel(listing.lease_end_date)}
            </p>
            <p className="truncate text-sm font-bold">{listing.title}</p>
            <p className="text-sm font-extrabold text-brand-700">
              {formatManwon(listing.deposit)} / {formatManwon(listing.monthly_rent)}
            </p>
          </Link>
          {error && <p className="text-xs font-semibold text-red-600">⚠️ {error}</p>}
          {handover ? (
            <Link href={`/handovers/${handover.id}`} className="btn-outline w-full py-2">
              🔑 교대 진행 상황 보기
            </Link>
          ) : (
            !amOwner &&
            listing.status === "active" && (
              <form action={requestHandover}>
                <input type="hidden" name="listingId" value={listing.id} />
                <input type="hidden" name="from" value={`/chat/${id}`} />
                <SubmitButton className="btn-primary w-full py-2">🔑 이 방으로 교대 요청하기</SubmitButton>
              </form>
            )
          )}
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
