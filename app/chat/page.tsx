import { Building2, UserRound } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/supabase/server";
import { formatDateTime } from "@/lib/format";

type Row = {
  id: string;
  owner_id: string;
  seeker_id: string;
  last_message_at: string;
  listing: { id: string; title: string } | null;
  owner: { nickname: string } | null;
  seeker: { nickname: string } | null;
};

export default async function ChatListPage() {
  const { supabase, user } = await getSessionUser();
  if (!user) redirect("/login?next=/chat");

  // 대화 목록과 안 읽은 메시지 수는 서로 독립이라 동시에 조회
  const [{ data }, { data: unread }] = await Promise.all([
    supabase
      .from("conversations")
      .select(
      "id, owner_id, seeker_id, last_message_at, listing:listings(id, title), owner:profiles!conversations_owner_id_fkey(nickname), seeker:profiles!conversations_seeker_id_fkey(nickname)",
    )
    .or(`owner_id.eq.${user.id},seeker_id.eq.${user.id}`)
      .order("last_message_at", { ascending: false }),
    supabase.from("messages").select("conversation_id").neq("sender_id", user.id).is("read_at", null),
  ]);
  const rows = (data ?? []) as unknown as Row[];

  const unreadCount = new Map<string, number>();
  unread?.forEach((m) => unreadCount.set(m.conversation_id, (unreadCount.get(m.conversation_id) ?? 0) + 1));

  return (
    <main className="space-y-4 p-4">
      <h1 className="text-xl font-extrabold">채팅</h1>
      {rows.length === 0 && (
        <p className="card text-center text-sm text-slate-500">
          아직 대화가 없어요. 마음에 드는 방에서 &quot;채팅으로 문의하기&quot;를 눌러 보세요.
        </p>
      )}
      <ul className="space-y-2">
        {rows.map((c) => {
          const amOwner = c.owner_id === user.id;
          const other = amOwner ? c.seeker : c.owner;
          const n = unreadCount.get(c.id) ?? 0;
          return (
            <li key={c.id}>
              <Link href={`/chat/${c.id}`} className="card flex items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-500">
                  {amOwner ? <UserRound className="h-5 w-5" aria-hidden /> : <Building2 className="h-5 w-5" aria-hidden />}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-bold">
                    {other?.nickname ?? "알 수 없음"}{" "}
                    <span className="text-xs font-normal text-slate-400">{amOwner ? "문의자" : "양도인"}</span>
                  </p>
                  <p className="truncate text-xs text-slate-500">{c.listing?.title ?? "삭제된 매물"}</p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-[11px] text-slate-400">{formatDateTime(c.last_message_at)}</p>
                  {n > 0 && <span className="badge mt-1 bg-red-500 text-white">{n}</span>}
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </main>
  );
}
