import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import ListingForm from "@/components/ListingForm";
import ListingQuotaNotice from "@/components/ListingQuotaNotice";
import { getSessionUser } from "@/lib/supabase/server";
import { getListingQuota } from "@/lib/listingQuota";

export default async function NewListingPage() {
  const { supabase, user } = await getSessionUser();
  if (!user) redirect("/login?next=/listings/new");
  const quota = await getListingQuota(supabase, user.id);

  return (
    <main className="space-y-4 p-4">
      <header className="flex items-center gap-2">
        <Link href="/" className="text-xl">
          <ChevronLeft className="h-6 w-6" aria-hidden />
        </Link>
        <h1 className="text-xl font-extrabold">방 내놓기</h1>
        <span className={`badge ml-auto ${quota.full ? "bg-amber-100 text-amber-800" : "bg-slate-100 text-slate-600"}`}>
          활성 매물 {quota.used} / {quota.max}개
        </span>
      </header>

      {quota.full ? (
        <ListingQuotaNotice used={quota.used} max={quota.max} />
      ) : (
        <>
          <p className="rounded-xl bg-brand-50 p-3 text-xs leading-relaxed text-brand-700">
            방바통은 중개 수수료 없이 실거주자끼리 직접 연결해요. 등록 후 <b>실거주 인증</b>(임대차계약서)을 마치면
            관리자 확인 뒤 매물이 공개돼요. 실거주자 보호를 위해 계정당 <b>활성 매물은 최대 {quota.max}개</b>까지예요.
          </p>
          <ListingForm />
        </>
      )}
    </main>
  );
}
