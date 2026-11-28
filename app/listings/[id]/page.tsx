import { Armchair, Building2, Check, ChevronLeft, Clock, Heart, Lock, MapPin, MessageCircle, PiggyBank, ShieldCheck, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getSessionUser } from "@/lib/supabase/server";
import { DEAL_TYPE_LABEL, LISTING_STATUS_LABEL, isHandoverItem, type Listing } from "@/lib/types";
import { calcSavedBrokerageFee, formatDate, formatManwon, photoUrl, remainingLabel, toPyeong } from "@/lib/format";
import BatonTimeline from "@/components/BatonTimeline";
import MapView from "@/components/map/Map";
import { deleteListing, startConversation, toggleFavorite } from "../actions";

export default async function ListingDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const [{ id }, { error: actionError }, { supabase, user }] = await Promise.all([
    params,
    searchParams,
    getSessionUser(),
  ]);

  // 매물 본문·상세 주소·찜 여부는 서로 독립이라 한 번에 조회
  const [{ data }, { data: addressDetail }, { data: fav }] = await Promise.all([
    supabase
      .from("listings")
      .select("*, listing_photos(storage_path, sort_order), owner:profiles!listings_owner_id_fkey(nickname, verified_at)")
      .eq("id", id)
      .maybeSingle(),
    // 상세 주소는 전용 RPC 로만 조회 (작성자·관리자·수락된 교대 상대방이 아니면 null)
    user ? supabase.rpc("get_listing_detail_address", { p_listing: id }) : Promise.resolve({ data: null }),
    user
      ? supabase.from("favorites").select("listing_id").eq("user_id", user.id).eq("listing_id", id).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);
  if (!data) notFound();
  const listing = data as Listing & { owner: { nickname: string; verified_at: string | null } | null };
  const isOwner = user?.id === listing.owner_id;
  const photos = [...(listing.listing_photos ?? [])].sort((a, b) => a.sort_order - b.sort_order);
  const savedFee = calcSavedBrokerageFee(listing.deposit, listing.monthly_rent);
  // options 안의 '살림 인계' 항목과 일반 방 옵션을 나눠서 보여준다
  const handoverItems = (listing.options ?? []).filter(isHandoverItem);
  const roomOptions = (listing.options ?? []).filter((o) => !isHandoverItem(o));

  const rows: [string, string][] = [
    ["거래 유형", DEAL_TYPE_LABEL[listing.deal_type]],
    ["방 종류", listing.room_type],
    ["보증금", `${formatManwon(listing.deposit)}원`],
    ["월세", `${formatManwon(listing.monthly_rent)}원`],
    ["관리비", listing.maintenance_fee ? `${formatManwon(listing.maintenance_fee)}원` : "없음"],
    ["계약 만료일", `${formatDate(listing.lease_end_date)} (${remainingLabel(listing.lease_end_date)})`],
    ["입주 가능일", formatDate(listing.available_from)],
    ["면적 / 층", `${listing.area_m2 ? `${listing.area_m2}㎡ (약 ${toPyeong(listing.area_m2)}평)` : "-"} / ${listing.floor != null ? `${listing.floor}층` : "-"}`],
    ["집주인 사전 협의", listing.landlord_consent === "agreed" ? "동의받음" : "아직 안 함"],
  ];

  return (
    <main className="pb-6">
      <div className="relative">
        {photos.length > 0 ? (
          <div className="flex snap-x snap-mandatory overflow-x-auto">
            {photos.map((p) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={p.storage_path} src={photoUrl(p.storage_path)} alt="" className="aspect-[4/3] w-full shrink-0 snap-center object-cover" />
            ))}
          </div>
        ) : (
          <div className="flex aspect-[4/3] items-center justify-center bg-slate-100 text-slate-300"><Building2 className="h-16 w-16" strokeWidth={1.4} aria-hidden /></div>
        )}
        <Link href="/" className="absolute left-3 top-3 inline-flex items-center rounded-full bg-white/90 py-1 pl-1.5 pr-3 text-sm font-bold shadow">
          <ChevronLeft className="h-4 w-4" aria-hidden />목록
        </Link>
        {photos.length > 1 && (
          <span className="absolute bottom-3 right-3 rounded-full bg-black/60 px-2 py-0.5 text-xs text-white">
            사진 {photos.length}장 · 옆으로 넘기기
          </span>
        )}
      </div>

      <div className="space-y-4 p-4">
        {actionError && <p className="card text-sm font-semibold text-red-600"><TriangleAlert className="mr-1 inline-block h-4 w-4 align-[-3px]" aria-hidden />{actionError}</p>}

        <section className="space-y-2">
          <div className="flex flex-wrap gap-1">
            <span className="badge bg-brand-50 text-brand-700">{DEAL_TYPE_LABEL[listing.deal_type]}</span>
            {listing.verified ? (
              <span className="badge bg-emerald-50 text-emerald-700"><ShieldCheck className="h-3.5 w-3.5" aria-hidden />이 매물 실거주 인증</span>
            ) : (
              <span className="badge bg-slate-100 text-slate-500">실거주 미인증</span>
            )}
            {listing.status !== "active" && (
              <span className="badge bg-slate-100 text-slate-600">{LISTING_STATUS_LABEL[listing.status]}</span>
            )}
          </div>
          <h1 className="text-xl font-extrabold">{listing.title}</h1>
          <p className="text-2xl font-extrabold text-brand-700">
            {formatManwon(listing.deposit)} / {formatManwon(listing.monthly_rent)}
          </p>
          {savedFee > 0 && (
            <p className="flex items-start gap-2 rounded-xl bg-emerald-50 px-3 py-2.5 text-sm leading-relaxed text-emerald-800">
              <PiggyBank className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              <span>
                공인중개사 중개 없이 직거래로 <b>약 {savedFee}만 원</b>의 중개수수료를 아낄 수 있어요.
                <span className="block text-[11px] text-emerald-700/80">
                  법정 중개보수 상한 요율 기준 추정치예요 (환산보증금 {formatManwon(listing.deposit + listing.monthly_rent * 100)}원).
                </span>
              </span>
            </p>
          )}
          <p className="text-sm text-slate-500">
            <MapPin className="mr-1 inline-block h-4 w-4 align-[-3px]" aria-hidden />{listing.address_public} · <Clock className="mr-1 inline-block h-4 w-4 align-[-3px]" aria-hidden />{remainingLabel(listing.lease_end_date)}
          </p>
          <p className="text-sm text-slate-500">
            올린 사람: <b>{listing.owner?.nickname ?? "알 수 없음"}</b>
            {/* 인증 배지는 사람이 아니라 '이 매물'의 인증 여부로만 표시 (위 배지 참고) */}
          </p>
        </section>

        {/* 계약 바통 타임라인: 기존 세입자 거주 구간 / 내가 이어받는 구간 */}
        <BatonTimeline
          leaseEnd={listing.lease_end_date}
          availableFrom={listing.available_from}
          dealType={listing.deal_type}
          variant="full"
        />

        {handoverItems.length > 0 && (
          <section className="card space-y-2 border-violet-200 bg-violet-50/40">
            <h2 className="flex items-center gap-1.5 font-bold">
              <Armchair className="h-4 w-4 text-violet-600" aria-hidden />
              살림살이 바통
              <span className="badge bg-violet-600 text-white">살림 무상 인계</span>
            </h2>
            <p className="text-xs text-slate-600">기존 세입자가 두고 가는 살림이에요. 이사 짐과 비용을 줄일 수 있어요.</p>
            <ul className="space-y-1 text-sm">
              {handoverItems.map((o) => (
                <li key={o} className="flex items-center gap-1.5">
                  <Check className="h-4 w-4 text-violet-600" aria-hidden />
                  {o}
                </li>
              ))}
            </ul>
          </section>
        )}

        {listing.deal_type === "sublease" && (
          <p className="rounded-xl bg-amber-50 p-3 text-xs leading-relaxed text-amber-800">
            <TriangleAlert className="mr-1 inline-block h-4 w-4 align-[-3px]" aria-hidden /><b>전대 매물이에요.</b> 집주인 동의 없는 전대는 원계약 해지 사유가 될 수 있고, 그 경우 입주자가 퇴거해야 할
            수 있어요. 보증금은 기존 세입자에게 지급되므로 반환 조건을 계약서에 꼭 적어 두세요. 교대 진행 중
            집주인 전대 동의서를 반드시 확인하세요.
          </p>
        )}

        <section className="card divide-y divide-slate-100 p-0 text-sm">
          {rows.map(([k, v]) => (
            <div key={k} className="flex justify-between px-4 py-2.5">
              <span className="text-slate-500">{k}</span>
              <span className="text-right font-semibold">{v}</span>
            </div>
          ))}
          {typeof addressDetail === "string" && addressDetail && (
            <div className="flex justify-between bg-green-50 px-4 py-2.5">
              <span className="text-slate-500">상세 주소</span>
              <span className="text-right font-semibold">{addressDetail}</span>
            </div>
          )}
        </section>

        {roomOptions.length > 0 && (
          <section className="card">
            <h2 className="mb-2 font-bold">옵션</h2>
            <div className="flex flex-wrap gap-1.5">
              {roomOptions.map((o) => (
                <span key={o} className="badge bg-slate-100 text-slate-700">
                  {o}
                </span>
              ))}
            </div>
          </section>
        )}

        {listing.description && (
          <section className="card">
            <h2 className="mb-2 font-bold">설명</h2>
            <p className="whitespace-pre-wrap text-sm leading-relaxed">{listing.description}</p>
          </section>
        )}

        <section className="space-y-2">
          <h2 className="font-bold">위치 (대략)</h2>
          <MapView
            points={[{ id: listing.id, lat: listing.lat, lng: listing.lng, label: listing.address_public }]}
            height={200}
            linkToListing={false}
          />
        </section>

        {isOwner ? (
          <section className="card space-y-2">
            <h2 className="font-bold">내 매물 관리</h2>
            <p className="text-sm">
              상태: <b>{LISTING_STATUS_LABEL[listing.status]}</b>
            </p>
            {(listing.status === "draft" || listing.status === "pending_verification") && (
              <Link href={`/me/verify?listing=${listing.id}`} className="btn-primary w-full">
                {listing.status === "draft" ? "실거주 인증하고 공개하기" : "인증 신청 상태 보기"}
              </Link>
            )}
            <div className="flex gap-2">
              <Link href={`/listings/${listing.id}/edit`} className="btn-outline flex-1">
                수정
              </Link>
              {(listing.status === "draft" || listing.status === "pending_verification") && (
                <form action={deleteListing} className="flex-1">
                  <input type="hidden" name="listingId" value={listing.id} />
                  <button className="btn-danger w-full">삭제</button>
                </form>
              )}
            </div>
          </section>
        ) : listing.status === "matched" ? (
          <p className="rounded-xl bg-amber-50 p-3 text-center text-sm font-semibold text-amber-800">
            <Lock className="mr-1 inline-block h-4 w-4 align-[-3px]" aria-hidden />현재 다른 입주 희망자와 교대가 진행 중입니다.
          </p>
        ) : (
          listing.status === "active" && (
            <div className="sticky bottom-20 flex gap-2">
              <form action={toggleFavorite}>
                <input type="hidden" name="listingId" value={listing.id} />
                <input type="hidden" name="favorited" value={fav ? "1" : "0"} />
                <button className="btn-outline h-full" aria-label={fav ? "찜 해제" : "찜하기"} aria-pressed={!!fav}>
                  <Heart className={`h-5 w-5 ${fav ? "fill-red-500 text-red-500" : "text-slate-500"}`} aria-hidden />
                </button>
              </form>
              <form action={startConversation} className="flex-1">
                <input type="hidden" name="listingId" value={listing.id} />
                <button className="btn-primary w-full py-3 text-base"><MessageCircle className="h-5 w-5" aria-hidden />채팅으로 문의하기</button>
              </form>
            </div>
          )
        )}
      </div>
    </main>
  );
}
