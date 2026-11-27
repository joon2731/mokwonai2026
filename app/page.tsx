import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import type { Listing } from "@/lib/types";
import { addMonths, formatManwon } from "@/lib/format";
import ListingCard from "@/components/ListingCard";
import MapView from "@/components/map/Map";
import CampusFilter from "@/components/CampusFilter";
import { Suspense } from "react";
import { DEFAULT_RADIUS, findUniversity, radiusMeters } from "@/lib/universities";
import { distanceLabel, formatDistance, haversineMeters } from "@/lib/geo";

type SP = Record<string, string | undefined>;

const REMAINING: Record<string, [number, number]> = {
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

  // 학교·반경은 위쪽 학교 필터에서 따로 다루므로, 아래 "검색 필터 (적용 중)" 표시에서는 뺀다
  const filtered = Object.entries(sp).some(([k, v]) => k !== "uni" && k !== "radius" && !!v);

  return (
    <main className="space-y-4 p-4">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-extrabold">
            방바통 <span className="text-brand-600">🔑</span>
          </h1>
          <p className="text-xs text-gray-500">남은 계약, 다음 사람에게 바통 터치</p>
        </div>
        <Link href="/listings/new" className="btn-primary">
          + 방 내놓기
        </Link>
      </header>

      <Suspense fallback={null}>
        <CampusFilter />
      </Suspense>

      <MapView
        points={listings.map((l) => ({
          id: l.id,
          lat: l.lat,
          lng: l.lng,
          label: `${formatManwon(l.deposit)}/${l.monthly_rent}`,
          verified: l.verified,
        }))}
        campus={campus ? { name: campus.name, lat: campus.lat, lng: campus.lng, radius } : null}
      />

      <details className="card" open={filtered}>
        <summary className="cursor-pointer text-sm font-bold">🔍 검색 필터 {filtered && "(적용 중)"}</summary>
        <form className="mt-3 grid grid-cols-2 gap-3 text-sm">
          {/* 학교 주변 필터는 위에서 고른 값을 그대로 유지 */}
          {sp.uni && <input type="hidden" name="uni" value={sp.uni} />}
          {sp.uni && sp.radius && <input type="hidden" name="radius" value={sp.radius} />}
          <label className="col-span-2">
            <span className="label">거래 유형</span>
            <select name="deal" defaultValue={sp.deal ?? ""} className="input">
              <option value="">전체</option>
              <option value="transfer">계약 승계 (양도)</option>
              <option value="sublease">전대 (재임대)</option>
            </select>
          </label>
          <label>
            <span className="label">보증금 최대 (만원)</span>
            <input name="maxDeposit" type="number" min={0} defaultValue={sp.maxDeposit} className="input" />
          </label>
          <label>
            <span className="label">월세 최대 (만원)</span>
            <input name="maxRent" type="number" min={0} defaultValue={sp.maxRent} className="input" />
          </label>
          <label>
            <span className="label">남은 기간</span>
            <select name="remaining" defaultValue={sp.remaining ?? ""} className="input">
              <option value="">전체</option>
              <option value="1-3">1~3개월</option>
              <option value="3-6">3~6개월</option>
              <option value="6-12">6~12개월</option>
              <option value="12+">1년 이상</option>
            </select>
          </label>
          <label>
            <span className="label">이 날짜까지 입주 가능</span>
            <input name="availableBy" type="date" defaultValue={sp.availableBy} className="input" />
          </label>
          <label className="col-span-2 flex items-center gap-2">
            <input name="verified" type="checkbox" value="1" defaultChecked={sp.verified === "1"} />
            실거주 인증 매물만 보기
          </label>
          <div className="col-span-2 flex gap-2">
            <button className="btn-primary flex-1">검색</button>
            <Link href="/" className="btn-outline">
              초기화
            </Link>
          </div>
        </form>
      </details>

      <section className="space-y-2">
        <h2 className="text-sm font-bold text-gray-600">
          {campus
            ? `${campus.short} ${radius ? `${formatDistance(radius)} 이내` : "주변"} 매물 ${listings.length}개 · 가까운 순`
            : `매물 ${listings.length}개`}
        </h2>
        {error && <p className="card text-sm text-red-600">매물을 불러오지 못했어요: {error.message}</p>}
        {listings.length === 0 && !error && (
          <p className="card text-center text-sm text-gray-500">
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
