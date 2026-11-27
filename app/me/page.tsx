import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionProfile } from "@/lib/supabase/server";
import { LISTING_STATUS_LABEL, type Listing } from "@/lib/types";
import ListingCard from "@/components/ListingCard";
import { logout } from "../login/actions";
import { updateNickname } from "./actions";

export default async function MePage() {
  const { supabase, user, profile } = await getSessionProfile();
  if (!user || !profile) redirect("/login?next=/me");

  const { data } = await supabase
    .from("listings")
    .select("*, listing_photos(storage_path, sort_order)")
    .eq("owner_id", user.id)
    .order("created_at", { ascending: false });
  const listings = (data ?? []) as Listing[];

  return (
    <main className="space-y-4 p-4">
      <h1 className="text-xl font-extrabold">마이페이지</h1>

      <section className="card space-y-3">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-100 text-2xl">👤</div>
          <div>
            <p className="font-bold">
              {profile.nickname}{" "}
              {profile.verified_at ? (
                <span className="badge bg-green-50 text-green-700">✔ 실거주 인증</span>
              ) : (
                <span className="badge bg-gray-100 text-gray-500">미인증</span>
              )}
            </p>
            <p className="text-xs text-gray-500">{user.email}</p>
          </div>
        </div>
        <form action={updateNickname} className="flex gap-2">
          <input name="nickname" defaultValue={profile.nickname} maxLength={20} className="input" />
          <button className="btn-outline shrink-0">닉네임 변경</button>
        </form>
      </section>

      <section className="grid grid-cols-3 gap-2 text-center text-sm font-semibold">
        <Link href="/favorites" className="card p-3">
          ♡<br />찜 목록
        </Link>
        <Link href="/me/verify" className="card p-3">
          🪪<br />실거주 인증
        </Link>
        <Link href="/handovers" className="card p-3">
          🔑<br />교대 진행
        </Link>
      </section>

      {profile.role === "admin" && (
        <Link href="/admin" className="btn-outline w-full">
          🛠 관리자 페이지
        </Link>
      )}

      <section className="space-y-2">
        <div className="flex items-center justify-between">
          <h2 className="font-bold">내 매물 {listings.length}개</h2>
          <Link href="/listings/new" className="text-sm font-bold text-brand-600">
            + 방 내놓기
          </Link>
        </div>
        {listings.map((l) => (
          <div key={l.id} className="space-y-1">
            <p className="px-1 text-xs font-semibold text-gray-500">{LISTING_STATUS_LABEL[l.status]}</p>
            <ListingCard listing={l} />
          </div>
        ))}
      </section>

      <form action={logout}>
        <button className="w-full py-3 text-sm text-gray-400 underline">로그아웃</button>
      </form>
    </main>
  );
}
