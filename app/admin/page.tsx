import { FileText, TriangleAlert, Wrench } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionProfile } from "@/lib/supabase/server";
import { LISTING_STATUS_LABEL, type ListingStatus } from "@/lib/types";
import { formatDateTime } from "@/lib/format";
import SubmitButton from "@/components/SubmitButton";
import { reviewVerification, setListingHidden } from "./actions";

type Pending = {
  id: string;
  doc_paths: string[];
  created_at: string;
  user: { nickname: string } | null;
  listing: { id: string; title: string; address_public: string } | null;
};

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const { supabase, user, profile } = await getSessionProfile();
  if (!user) redirect("/login?next=/admin");
  if (profile?.role !== "admin") {
    return (
      <main className="p-4">
        <p className="card text-sm text-slate-500">관리자만 볼 수 있는 페이지예요.</p>
      </main>
    );
  }

  const [{ data: pendingData }, { data: listings }] = await Promise.all([
    supabase
      .from("verifications")
      .select(
        "id, doc_paths, created_at, user:profiles!verifications_user_id_fkey(nickname), listing:listings(id, title, address_public)",
      )
      .eq("status", "pending")
      .order("created_at"),
    supabase
      .from("listings")
      .select("id, title, status, verified, created_at")
      .order("created_at", { ascending: false })
      .limit(50),
  ]);
  const pending = (pendingData ?? []) as unknown as Pending[];

  // 비공개 서류는 10분짜리 서명 URL 로만 연다
  const signed = new Map<string, string>();
  const allPaths = pending.flatMap((p) => p.doc_paths);
  if (allPaths.length) {
    const { data } = await supabase.storage.from("verification-docs").createSignedUrls(allPaths, 600);
    data?.forEach((d) => d.signedUrl && d.path && signed.set(d.path, d.signedUrl));
  }

  return (
    <main className="space-y-4 p-4">
      <h1 className="flex items-center gap-1.5 text-xl font-extrabold"><Wrench className="h-5 w-5 text-slate-500" aria-hidden />관리자</h1>
      {error && <p className="card text-sm font-semibold text-red-600"><TriangleAlert className="mr-1 inline-block h-4 w-4 align-[-3px]" aria-hidden />{error}</p>}

      <section className="space-y-2">
        <h2 className="font-bold">실거주 인증 심사 ({pending.length})</h2>
        {pending.length === 0 && <p className="card text-sm text-slate-500">대기 중인 신청이 없어요.</p>}
        {pending.map((v) => (
          <div key={v.id} className="card space-y-2">
            <p className="text-xs text-slate-500">
              {formatDateTime(v.created_at)} · 신청자 <b>{v.user?.nickname}</b>
            </p>
            {v.listing && (
              <Link href={`/listings/${v.listing.id}`} className="block font-bold">
                {v.listing.title}
                <span className="block text-xs font-normal text-slate-500">매물 주소: {v.listing.address_public}</span>
              </Link>
            )}
            <div className="flex flex-wrap gap-2">
              {v.doc_paths.map((p, i) => (
                <a
                  key={p}
                  href={signed.get(p)}
                  target="_blank"
                  rel="noreferrer"
                  className="badge bg-brand-50 px-3 py-1 text-brand-700"
                >
                  <FileText className="mr-1 inline-block h-4 w-4 align-[-3px]" aria-hidden />서류 {i + 1} 열기
                </a>
              ))}
            </div>
            <p className="text-xs text-slate-500">계약서의 주소·임차인 이름이 매물·신청자와 맞는지 확인하세요.</p>
            <form action={reviewVerification} className="space-y-2">
              <input type="hidden" name="id" value={v.id} />
              <input name="reason" placeholder="반려 사유 (반려할 때 필수)" className="input" />
              <div className="flex gap-2">
                <SubmitButton name="decision" value="approve" className="btn-primary flex-1">
                  승인
                </SubmitButton>
                <SubmitButton name="decision" value="reject" className="btn-danger flex-1">
                  반려
                </SubmitButton>
              </div>
            </form>
          </div>
        ))}
      </section>

      <section className="space-y-2">
        <h2 className="font-bold">최근 매물</h2>
        <div className="card divide-y divide-slate-100 p-0">
          {(listings ?? []).map((l) => (
            <div key={l.id} className="flex items-center gap-2 px-3 py-2 text-sm">
              <Link href={`/listings/${l.id}`} className="min-w-0 flex-1 truncate">
                {l.title}
                <span className="block text-xs text-slate-500">{LISTING_STATUS_LABEL[l.status as ListingStatus]}</span>
              </Link>
              <form action={setListingHidden}>
                <input type="hidden" name="listingId" value={l.id} />
                <input type="hidden" name="hidden" value={l.status === "hidden" ? "0" : "1"} />
                <button className="btn-outline px-2 py-1 text-xs">{l.status === "hidden" ? "복구" : "숨김"}</button>
              </form>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
