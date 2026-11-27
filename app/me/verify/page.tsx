import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionProfile } from "@/lib/supabase/server";
import { LISTING_STATUS_LABEL, type ListingStatus } from "@/lib/types";
import { formatDateTime } from "@/lib/format";
import { submitVerification } from "../actions";
import SubmitButton from "@/components/SubmitButton";

const V_LABEL = { pending: "심사 중 ⏳", approved: "승인됨 ✅", rejected: "반려됨 ❌" } as const;

export default async function VerifyPage({
  searchParams,
}: {
  searchParams: Promise<{ listing?: string; error?: string; done?: string }>;
}) {
  const { listing: listingId, error, done } = await searchParams;
  const { supabase, user } = await getSessionProfile();
  if (!user) redirect("/login?next=/me/verify");

  const { data: myListings } = await supabase
    .from("listings")
    .select("id, title, status")
    .eq("owner_id", user.id)
    .order("created_at", { ascending: false });

  const selected = myListings?.find((l) => l.id === listingId);
  const { data: history } = selected
    ? await supabase
        .from("verifications")
        .select("id, status, reject_reason, created_at")
        .eq("listing_id", selected.id)
        .order("created_at", { ascending: false })
    : { data: null };

  return (
    <main className="space-y-4 p-4">
      <header className="flex items-center gap-2">
        <Link href="/me" className="text-xl">
          ←
        </Link>
        <h1 className="text-xl font-extrabold">실거주 인증</h1>
      </header>

      <div className="rounded-xl bg-brand-50 p-3 text-xs leading-relaxed text-brand-700">
        실제로 그 방에 사는 사람인지 확인하는 절차예요. <b>임대차계약서</b>를 올려 주시면 관리자가 계약서 주소와
        매물 주소가 맞는지 확인한 뒤 매물을 공개하고 &quot;실거주 인증&quot; 배지를 달아 드려요.
        <br />
        🔒 서류는 비공개 저장소에 보관되고 관리자만 볼 수 있어요.{" "}
        <b>주민등록번호 뒷자리 등 민감한 정보는 가리고</b> 올려 주세요.
      </div>

      {done && <p className="card text-sm font-semibold text-green-700">✅ 인증 신청이 접수됐어요! 관리자 확인 후 공개돼요.</p>}
      {error && <p className="card text-sm font-semibold text-red-600">⚠️ {error}</p>}

      <section className="card space-y-2">
        <h2 className="font-bold">인증할 매물</h2>
        {!myListings?.length && (
          <p className="text-sm text-gray-500">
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
                  l.id === listingId ? "border-brand-500 bg-brand-50" : "border-gray-200"
                }`}
              >
                <span className="truncate font-semibold">{l.title}</span>
                <span className="shrink-0 text-gray-500">{LISTING_STATUS_LABEL[l.status as ListingStatus]}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {selected && (
        <>
          {(selected.status === "draft" || selected.status === "pending_verification") && (
            <form action={submitVerification} className="card space-y-3">
              <input type="hidden" name="listingId" value={selected.id} />
              <h2 className="font-bold">서류 올리기</h2>
              <label className="block">
                <span className="label">임대차계약서 (필수)</span>
                <input name="contract" type="file" accept="image/*,application/pdf" required className="block w-full text-sm" />
              </label>
              <label className="block">
                <span className="label">주민등록초본 또는 공과금 고지서 (선택)</span>
                <input name="extra" type="file" accept="image/*,application/pdf" className="block w-full text-sm" />
              </label>
              <SubmitButton className="btn-primary w-full">
                {selected.status === "pending_verification" ? "서류 다시 제출하기" : "인증 신청하기"}
              </SubmitButton>
            </form>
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
