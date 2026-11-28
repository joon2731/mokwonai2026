import { KeyRound, Plus } from "lucide-react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import type { Listing } from "@/lib/types";
import { addMonths, firstPhoto, formatManwon, photoUrl, remainingBadge, roomSizeLabel, shortAddress } from "@/lib/format";
import ListingCard from "@/components/ListingCard";
import MapView from "@/components/map/Map";
import HomeFilterPanel from "@/components/HomeFilterPanel";
import { Suspense } from "react";
import { DEFAULT_RADIUS, findUniversity, radiusMeters } from "@/lib/universities";
import { distanceLabel, formatDistance, haversineMeters } from "@/lib/geo";

type SP = Record<string, string | undefined>;

// 남은 기간 필터 [최소, 최대) 개월. 0-2·3-6·6+ 는 대학가 학기 빠른 칩에서도 쓴다.
const REMAINING: Record<string, [number, number]> = {
  "0-2": [0, 3], // 방학 단기 ~2개월
  "6+": [6, 1200], // 장기 잔여 6개월+
  "1-3": [1, 3],
  "3-6": [3, 6],
  "6-12": [6, 12],
  "12+": [12, 1200],
};

export default async function HomePage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const supabase = await createClient();

  let q = supabase
    .from("listings")
    .select("*, listing_photos(storage_path, sort_order)")
    .eq("status", "active")
    .order("created_at", { ascending: false })
    .limit(100);

  if (sp.deal === "transfer" || sp.deal === "sublease") q = q.eq("deal_type", sp.deal);
  if (sp.maxDeposit && !isNaN(Number(sp.maxDeposit))) q = q.lte("deposit", Number(sp.maxDeposit));
  if (sp.maxRent && !isNaN(Number(sp.maxRent))) q = q.lte("monthly_rent", Number(sp.maxRent));
  if (sp.verified === "1") q = q.eq("verified", true);
  if (sp.remaining && REMAINING[sp.remaining]) {
    const [min, max] = REMAINING[sp.remaining];
    q = q.gte("lease_end_date", addMonths(min)).lt("lease_end_date", addMonths(max));
  }
  if (sp.availableBy && /^\d{4}-\d{2}-\d{2}$/.test(sp.availableBy)) q = q.lte("available_from", sp.availableBy);

  const { data, error } = await q;
  let listings = (data ?? []) as Listing[];

  // 학교 주변 필터: 학교 좌표에서 반경 이내만, 가까운 순으로
  const campus = findUniversity(sp.uni);
  const radius = campus ? radiusMeters(sp.radius ?? DEFAULT_RADIUS) : null;
  const distances = new Map<string, number>();
  if (campus) {
    listings.forEach((l) => distances.set(l.id, haversineMeters(campus, l)));
    listings = listings
      .filter((l) => radius === null || distances.get(l.id)! <= radius)
      .sort((a, b) => distances.get(a.id)! - distances.get(b.id)!);
  }

  return (
    <main className="space-y-3 p-4">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-extrabold">
            <span className="inline-flex items-center gap-1.5">방바통 <KeyRound className="h-6 w-6 text-blue-600" strokeWidth={2.4} aria-hidden /></span>
          </h1>
          <p className="text-xs text-slate-500">남은 계약, 다음 사람에게 바통 터치</p>
        </div>
        <Link href="/listings/new" className="btn-primary px-3.5">
          <Plus className="h-4 w-4" strokeWidth={2.6} aria-hidden />방 내놓기
        </Link>
      </header>

      {/* 학교 선택 + 반경 + 상세 필터를 하나로 묶은 패널 (값은 모두 URL 쿼리에 저장) */}
      <Suspense fallback={<div className="card h-[92px] animate-pulse bg-slate-100" />}>
        <HomeFilterPanel />
      </Suspense>

      <MapView
        points={listings.map((l) => ({
          id: l.id,
          lat: l.lat,
          lng: l.lng,
          label: `${formatManwon(l.deposit)} / ${formatManwon(l.monthly_rent)}`,
          verified: l.verified,
          // 2단 핀 윗줄: [승계|전대] 잔여 기간
          deal: l.deal_type,
          months: remainingBadge(l.lease_end_date).replace(/^잔여 /, ""),
          // 핀을 누르면 지도 아래에 뜨는 미리보기 카드
          preview: {
            title: l.title,
            price: `${formatManwon(l.deposit)} / 월 ${formatManwon(l.monthly_rent)}`,
            remaining: remainingBadge(l.lease_end_date),
            sub: `${roomSizeLabel(l.room_type, l.area_m2)} · ${shortAddress(l.address_public)}`,
            photo: (() => {
              const path = firstPhoto(l.listing_photos);
              return path ? photoUrl(path) : null;
            })(),
          },
        }))}
        campus={campus ? { name: campus.name, lat: campus.lat, lng: campus.lng, radius } : null}
      />

      <section className="space-y-2">
        <h2 className="text-sm font-bold text-slate-600">
          {campus
            ? `${campus.short} ${radius ? `${formatDistance(radius)} 이내` : "주변"} 매물 ${listings.length}개 · 가까운 순`
            : `매물 ${listings.length}개`}
        </h2>
        {error && <p className="card text-sm text-red-600">매물을 불러오지 못했어요: {error.message}</p>}
        {listings.length === 0 && !error && (
          <p className="card text-center text-sm text-slate-500">
            {campus && radius ? (
              <>
                {campus.short} {formatDistance(radius)} 안에는 아직 매물이 없어요.
                <br />
                반경을 넓혀 보세요.
              </>
            ) : (
              <>
                조건에 맞는 매물이 아직 없어요.
                <br />첫 번째로 방을 내놓아 보세요!
              </>
            )}
          </p>
        )}
        {listings.map((l) => (
          <ListingCard
            key={l.id}
            listing={l}
            distanceLabel={campus ? distanceLabel(campus.short, distances.get(l.id)!) : undefined}
          />
        ))}
      </section>
    </main>
  );
}
