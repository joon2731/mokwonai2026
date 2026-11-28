import { ChevronLeft, CircleCheck, Lock, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/supabase/server";
import { LISTING_STATUS_LABEL, type ListingStatus } from "@/lib/types";
import { formatDateTime } from "@/lib/format";
import VerifyForm from "@/components/verify/VerifyForm";

const V_LABEL = { pending: "심사 중", approved: "승인됨", rejected: "반려됨" } as const;

export default async function VerifyPage({
  searchParams,
}: {
  searchParams: Promise<{ listing?: string; error?: string; done?: string }>;
}) {
  const { listing: listingId, error, done } = await searchParams;
  const { supabase, user } = await getSessionUser();
  if (!user) redirect("/login?next=/me/verify");

  // 내 매물 목록과 인증 이력을 동시에 조회 (이력은 내 매물일 때만 사용)
  const validId = !!listingId && /^[0-9a-f-]{36}$/i.test(listingId);
  const [{ data: myListings }, { data: historyRows }] = await Promise.all([
    supabase.from("listings").select("id, title, status").eq("owner_id", user.id).order("created_at", { ascending: false }),
    validId
      ? supabase
          .from("verifications")
          .select("id, status, reject_reason, created_at")
          .eq("listing_id", listingId)
          .order("created_at", { ascending: false })
      : Promise.resolve({ data: null }),
  ]);

  const selected = myListings?.find((l) => l.id === listingId);
  const history = selected ? historyRows : null;

  return (
    <main className="space-y-4 p-4">
      <header className="flex items-center gap-2">
        <Link href="/me" className="text-xl">
          <ChevronLeft className="h-6 w-6" aria-hidden />
        </Link>
        <h1 className="text-xl font-extrabold">실거주 인증</h1>
      </header>

      <div className="rounded-xl bg-brand-50 p-3 text-xs leading-relaxed text-brand-700">
        실제로 그 방에 사는 사람인지 확인하는 절차예요. <b>임대차계약서</b>를 올려 주시면 관리자가 계약서 주소와
        매물 주소가 맞는지 확인한 뒤 매물을 공개하고 &quot;실거주 인증&quot; 배지를 달아 드려요.
        <br />
        <Lock className="mr-1 inline-block h-4 w-4 align-[-3px]" aria-hidden />서류는 비공개 저장소에 보관되고 관리자만 볼 수 있어요. 사진을 고르면 <b>화면에서 바로 민감한 정보를
        가릴 수 있고</b>, 가린 결과물만 서버로 올라가요.
      </div>

      {done && <p className="card text-sm font-semibold text-green-700"><CircleCheck className="mr-1 inline-block h-4 w-4 align-[-3px]" aria-hidden />인증 신청이 접수됐어요! 관리자 확인 후 공개돼요.</p>}
      {error && <p className="card text-sm font-semibold text-red-600"><TriangleAlert className="mr-1 inline-block h-4 w-4 align-[-3px]" aria-hidden />{error}</p>}

      <section className="card space-y-2">
        <h2 className="font-bold">인증할 매물</h2>
        {!myListings?.length && (
          <p className="text-sm text-slate-500">
            아직 등록한 매물이 없어요.{" "}
            <Link href="/listings/new" className="font-bold text-brand-600">
              방 내놓기 →
            </Link>
          </p>
        )}
        <ul className="space-y-1">
          {myListings?.map((l) => (
            <li key={l.id}>
              <Link
                href={`/me/verify?listing=${l.id}`}
                className={`flex justify-between rounded-xl border px-3 py-2 text-sm ${
                  l.id === listingId ? "border-brand-500 bg-brand-50" : "border-slate-200"
                }`}
              >
                <span className="truncate font-semibold">{l.title}</span>
                <span className="shrink-0 text-slate-500">{LISTING_STATUS_LABEL[l.status as ListingStatus]}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {selected && (
        <>
          {(selected.status === "draft" || selected.status === "pending_verification") && (
            <VerifyForm listingId={selected.id} resubmit={selected.status === "pending_verification"} />
          )}

          {history && history.length > 0 && (
            <section className="card space-y-2">
              <h2 className="font-bold">신청 기록</h2>
              {history.map((v) => (
                <div key={v.id} className="flex justify-between text-sm">
                  <span>{formatDateTime(v.created_at)}</span>
                  <span>
                    {V_LABEL[v.status as keyof typeof V_LABEL]}
                    {v.reject_reason && <span className="block text-xs text-red-500">{v.reject_reason}</span>}
                  </span>
                </div>
              ))}
            </section>
          )}
        </>
      )}
    </main>
  );
}
