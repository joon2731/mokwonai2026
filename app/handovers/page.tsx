import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/supabase/server";
import { HANDOVER_STATUS_LABEL, HANDOVER_STEPS, stepIndex, type HandoverStatus } from "@/lib/handover";
import { formatDateTime } from "@/lib/format";

type Row = {
  id: string;
  status: HandoverStatus;
  owner_id: string;
  updated_at: string;
  listing: { id: string; title: string } | null;
};

export default async function HandoverListPage() {
  const { supabase, user } = await getSessionUser();
  if (!user) redirect("/login?next=/handovers");

  const { data } = await supabase
    .from("handovers")
    .select("id, status, owner_id, updated_at, listing:listings(id, title)")
    .or(`owner_id.eq.${user.id},seeker_id.eq.${user.id}`)
    .order("updated_at", { ascending: false });
  const rows = (data ?? []) as unknown as Row[];
  const open = rows.filter((r) => r.status !== "completed" && r.status !== "cancelled");
  const closed = rows.filter((r) => r.status === "completed" || r.status === "cancelled");

  const Item = ({ r }: { r: Row }) => {
    const idx = stepIndex(r.status);
    const pct = r.status === "cancelled" ? 0 : Math.round((idx / (HANDOVER_STEPS.length - 1)) * 100);
    return (
      <Link href={`/handovers/${r.id}`} className="card block space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-slate-500">{r.owner_id === user.id ? "내가 넘기는 방" : "내가 받는 방"}</span>
          <span className="text-[11px] text-slate-400">{formatDateTime(r.updated_at)}</span>
        </div>
        <p className="truncate font-bold">{r.listing?.title ?? "매물 정보 없음"}</p>
        <div className="h-2 overflow-hidden rounded-full bg-slate-100">
          <div className="h-full rounded-full bg-brand-500" style={{ width: `${pct}%` }} />
        </div>
        <p className={`text-sm font-bold ${r.status === "cancelled" ? "text-slate-400" : "text-brand-700"}`}>
          {HANDOVER_STATUS_LABEL[r.status]}
        </p>
      </Link>
    );
  };

  return (
    <main className="space-y-4 p-4">
      <h1 className="text-xl font-extrabold">교대 진행</h1>
      {rows.length === 0 && (
        <p className="card text-center text-sm leading-relaxed text-slate-500">
          진행 중인 교대가 없어요.
          <br />
          채팅방에서 &quot;교대 요청하기&quot;를 누르면 여기서 단계별로 관리할 수 있어요.
        </p>
      )}
      {open.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-sm font-bold text-slate-600">진행 중 {open.length}</h2>
          {open.map((r) => (
            <Item key={r.id} r={r} />
          ))}
        </section>
      )}
      {closed.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-sm font-bold text-slate-600">끝난 교대 {closed.length}</h2>
          {closed.map((r) => (
            <Item key={r.id} r={r} />
          ))}
        </section>
      )}
    </main>
  );
}
