import { ArrowLeftRight, Heart, ShieldCheck, UserRound, Wrench } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/supabase/server";
import {
  ACTIVE_LISTING_STATUSES,
  LISTING_STATUS_LABEL,
  MAX_ACTIVE_LISTINGS,
  type Listing,
} from "@/lib/types";
import ListingCard from "@/components/ListingCard";
import { logout } from "../login/actions";
import { updateNickname } from "./actions";

export default async function MePage() {
  const { supabase, user } = await getSessionUser();
  if (!user) redirect("/login?next=/me");

  // 프로필과 내 매물 목록을 동시에 조회
  const [{ data: profile }, { data }] = await Promise.all([
    supabase.from("profiles").select("id, nickname, verified_at, role").eq("id", user.id).single(),
    supabase
      .from("listings")
      .select("*, listing_photos(storage_path, sort_order)")
      .eq("owner_id", user.id)
      .order("created_at", { ascending: false }),
  ]);
  if (!profile) redirect("/login?next=/me");
  const listings = (data ?? []) as Listing[];
  const activeCount = listings.filter((l) => ACTIVE_LISTING_STATUSES.includes(l.status)).length;
  const quotaFull = activeCount >= MAX_ACTIVE_LISTINGS;
  const verifiedCount = listings.filter((l) => l.verified).length;

  return (
    <main className="space-y-4 p-4">
      <h1 className="text-xl font-extrabold">마이페이지</h1>

      <section className="card space-y-3">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-blue-50 text-blue-600"><UserRound className="h-6 w-6" aria-hidden /></div>
          <div>
            <p className="font-bold">{profile.nickname}</p>
            {/* 인증은 사람이 아니라 매물 단위: 인증된 매물 수만 보여준다 */}
            <p className="text-xs text-slate-500">
              실거주 인증된 매물 <b className="text-green-700">{verifiedCount}개</b>
            </p>
            <p className="text-xs text-slate-500">{user.email}</p>
          </div>
        </div>
        <form action={updateNickname} className="flex gap-2">
          <input name="nickname" defaultValue={profile.nickname} maxLength={20} className="input" />
          <button className="btn-outline shrink-0">닉네임 변경</button>
        </form>
      </section>

      <section className="grid grid-cols-3 gap-2 text-center text-sm font-semibold text-slate-700">
        {(
          [
            { href: "/favorites", label: "찜 목록", Icon: Heart, tone: "bg-rose-50 text-rose-500" },
            { href: "/me/verify", label: "실거주 인증", Icon: ShieldCheck, tone: "bg-emerald-50 text-emerald-600" },
            { href: "/handovers", label: "교대 진행", Icon: ArrowLeftRight, tone: "bg-blue-50 text-blue-600" },
          ] as const
        ).map(({ href, label, Icon, tone }) => (
          <Link key={href} href={href} className="card flex flex-col items-center gap-1.5 p-3 transition hover:border-slate-300">
            <span className={`flex h-10 w-10 items-center justify-center rounded-full ${tone}`}>
              <Icon className="h-5 w-5" aria-hidden />
            </span>
            {label}
          </Link>
        ))}
      </section>

      {profile.role === "admin" && (
        <Link href="/admin" className="btn-outline w-full">
          <Wrench className="h-4 w-4" aria-hidden />관리자 페이지
        </Link>
      )}

      <section className="space-y-2">
        <div className="flex items-center justify-between">
          <h2 className="font-bold">내 매물 {listings.length}개</h2>
          {quotaFull ? (
            <span className="text-sm font-bold text-slate-400">+ 방 내놓기</span>
          ) : (
            <Link href="/listings/new" className="text-sm font-bold text-brand-600">
              + 방 내놓기
            </Link>
          )}
        </div>
        {/* 실거주자 보호 정책: 활성 매물 슬롯 현황 */}
        <div className="card space-y-2 p-3">
          <div className="flex items-center justify-between text-sm">
            <span className="font-semibold">활성 매물 슬롯</span>
            <span className={`font-extrabold ${quotaFull ? "text-amber-700" : "text-brand-700"}`}>
              {activeCount} / {MAX_ACTIVE_LISTINGS}개
            </span>
          </div>
          <div className="flex gap-1.5">
            {Array.from({ length: MAX_ACTIVE_LISTINGS }).map((_, i) => (
              <span
                key={i}
                className={`h-2.5 flex-1 rounded-full ${i < activeCount ? (quotaFull ? "bg-amber-400" : "bg-brand-500") : "bg-slate-200"}`}
              />
            ))}
          </div>
          <p className="text-xs text-slate-500">
            {quotaFull
              ? "슬롯을 모두 사용 중이에요. 교대가 완료되면 다시 등록할 수 있어요."
              : `실거주자 보호를 위해 인증 심사 중·공개 중·교대 중인 매물은 계정당 ${MAX_ACTIVE_LISTINGS}개까지예요.`}
          </p>
        </div>
        {listings.map((l) => (
          <div key={l.id} className="space-y-1">
            <p className="px-1 text-xs font-semibold text-slate-500">{LISTING_STATUS_LABEL[l.status]}</p>
            <ListingCard listing={l} />
          </div>
        ))}
      </section>

      <form action={logout}>
        <button className="w-full py-3 text-sm text-slate-400 underline">로그아웃</button>
      </form>
    </main>
  );
}
