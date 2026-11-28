"use client";

import { ChevronRight, TriangleAlert, Wallet } from "lucide-react";
import { startTransition, useActionState, useMemo, useState } from "react";
import MapView from "@/components/map/Map";
import DealTypeWizard from "@/components/DealTypeWizard";
import { saveListing, type FormState } from "@/app/listings/actions";
import { HANDOVER_ITEMS, ROOM_OPTIONS, ROOM_TYPES, type Listing } from "@/lib/types";
import { remainingLabel } from "@/lib/format";
import { SHORT_LEASE_DAYS, SHORT_LEASE_MESSAGE, daysUntil, scheduleError } from "@/lib/validators/listing";

export default function ListingForm({
  listing,
  addressDetail = "",
}: {
  listing?: Listing;
  addressDetail?: string;
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveListing, {});
  const [dealType, setDealType] = useState(listing?.deal_type ?? "transfer");
  const [wizardAnswer, setWizardAnswer] = useState<"yes" | "no" | null>(null);
  const [pos, setPos] = useState<{ lat: number; lng: number } | null>(
    listing ? { lat: listing.lat, lng: listing.lng } : null,
  );
  const [leaseEnd, setLeaseEnd] = useState(listing?.lease_end_date ?? "");
  const [previews, setPreviews] = useState<string[]>([]);
  const remaining = useMemo(() => (leaseEnd ? remainingLabel(leaseEnd) : null), [leaseEnd]);
  const [availableFrom, setAvailableFrom] = useState(listing?.available_from ?? "");
  // 일정 정합성: 입주 가능일 < 계약 만료일, 잔여 기간 30일 미만이면 경고
  const dateError = scheduleError(availableFrom, leaseEnd);
  const leftDays = leaseEnd ? daysUntil(leaseEnd) : null;
  const shortLease = leftDays !== null && leftDays < SHORT_LEASE_DAYS;

  return (
    <form
      // action={...} 대신 onSubmit 을 쓰는 이유: 오류가 나도 입력한 내용이 지워지지 않게 하기 위해
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => action(fd));
      }}
      className="space-y-5"
    >
      {listing && <input type="hidden" name="id" value={listing.id} />}

      <section className="card space-y-3">
        <h2 className="font-bold">1. 거래 유형</h2>
        {!listing && (
          <DealTypeWizard
            answer={wizardAnswer}
            onAnswer={(a) => {
              setWizardAnswer(a);
              setDealType(a === "yes" ? "transfer" : "sublease");
            }}
          />
        )}
        <div className="grid grid-cols-2 gap-2">
          {(
            [
              ["transfer", "계약 승계 (양도)", "집주인과 새로 계약해요. 가장 안전해요."],
              ["sublease", "전대 (재임대)", "내 계약을 유지하고 다시 빌려줘요."],
            ] as const
          ).map(([value, title, desc]) => (
            <label
              key={value}
              className={`cursor-pointer rounded-xl border-2 p-3 text-sm ${
                dealType === value ? "border-brand-500 bg-brand-50" : "border-slate-200"
              }`}
            >
              <input
                type="radio"
                name="deal_type"
                value={value}
                checked={dealType === value}
                onChange={() => setDealType(value)}
                className="sr-only"
              />
              <p className="font-bold">
                {title}
                {wizardAnswer && value === "transfer" && dealType === "transfer" && (
                  <span className="badge ml-1 bg-green-100 text-green-700">추천</span>
                )}
              </p>
              <p className="text-xs text-slate-500">{desc}</p>
            </label>
          ))}
        </div>
        {dealType === "sublease" && (
          <div className="space-y-1 rounded-xl bg-amber-50 p-3 text-xs leading-relaxed text-amber-800">
            <p>
              <TriangleAlert className="mr-1 inline-block h-4 w-4 align-[-3px]" aria-hidden /><b>전대는 집주인 동의가 꼭 필요해요 (민법 629조).</b> 동의 없는 전대는 원래 계약의 해지 사유가 되고,
              새 입주자가 갑자기 나가야 할 수도 있어요. 교대 진행 중 &apos;집주인 동의&apos; 단계에서 동의서를 서면으로
              꼭 받아 두세요.
            </p>
            <p>
              <Wallet className="mr-1 inline-block h-4 w-4 align-[-3px]" aria-hidden /><b>보증금 유의:</b> 전대에서는 새 입주자가 보증금을 <b>집주인이 아닌 나(기존 세입자)</b>에게 내요.
              전대차 계약서에 반환 시기와 방법을 꼭 적고, 내 원래 보증금은 집주인과의 계약이 끝날 때 따로 돌려받아요.
            </p>
          </div>
        )}
        <label className="block">
          <span className="label">집주인과 미리 이야기했나요?</span>
          <select name="landlord_consent" defaultValue={listing?.landlord_consent ?? "not_yet"} className="input">
            <option value="agreed">네, 양도/전대에 동의받았어요</option>
            <option value="not_yet">아직이에요</option>
          </select>
        </label>
      </section>

      <section className="card space-y-3">
        <h2 className="font-bold">2. 기본 정보</h2>
        <label className="block">
          <span className="label">제목</span>
          <input
            name="title"
            required
            maxLength={80}
            defaultValue={listing?.title}
            className="input"
            placeholder="예) 목원대 정문 5분, 풀옵션 원룸 6개월 양도"
          />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="label">방 종류</span>
            <select name="room_type" defaultValue={listing?.room_type ?? ROOM_TYPES[0]} className="input">
              {ROOM_TYPES.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="label">전용면적 (㎡ · 1평 ≈ 3.3㎡)</span>
            <input name="area_m2" type="number" step="0.1" min={0} defaultValue={listing?.area_m2 ?? ""} className="input" />
          </label>
          <label className="block">
            <span className="label">층</span>
            <input name="floor" type="number" defaultValue={listing?.floor ?? ""} className="input" />
          </label>
        </div>
        <label className="block">
          <span className="label">설명</span>
          <textarea
            name="description"
            rows={5}
            maxLength={3000}
            defaultValue={listing?.description}
            className="input"
            placeholder="방 상태, 주변 환경, 넘기는 이유, 두고 갈 수 있는 가구 등을 적어 주세요."
          />
        </label>
      </section>

      <section className="card space-y-3">
        <h2 className="font-bold">3. 금액 (만원)</h2>
        <div className="grid grid-cols-3 gap-2">
          <label className="block">
            <span className="label">보증금</span>
            <input name="deposit" type="number" min={0} required defaultValue={listing?.deposit} className="input" />
          </label>
          <label className="block">
            <span className="label">월세</span>
            <input name="monthly_rent" type="number" min={0} required defaultValue={listing?.monthly_rent} className="input" />
          </label>
          <label className="block">
            <span className="label">관리비</span>
            <input name="maintenance_fee" type="number" min={0} defaultValue={listing?.maintenance_fee ?? 0} className="input" />
          </label>
        </div>
      </section>

      <section className="card space-y-3">
        <h2 className="font-bold">4. 기간</h2>
        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="label">계약 만료일</span>
            <input
              name="lease_end_date"
              type="date"
              required
              value={leaseEnd}
              onChange={(e) => setLeaseEnd(e.target.value)}
              className="input"
            />
          </label>
          <label className="block">
            <span className="label">입주 가능일</span>
            <input
              name="available_from"
              type="date"
              required
              value={availableFrom}
              onChange={(e) => setAvailableFrom(e.target.value)}
              max={leaseEnd || undefined}
              aria-invalid={!!dateError}
              className={`input ${dateError ? "border-red-400 focus:border-red-500 focus:ring-red-100" : ""}`}
            />
          </label>
        </div>
        {dateError && <p className="text-sm font-semibold text-red-600"><TriangleAlert className="mr-1 inline-block h-4 w-4 align-[-3px]" aria-hidden />{dateError}</p>}
        {remaining && !dateError && <p className="text-sm font-bold text-brand-700">⏳ 계약 {remaining}</p>}
      </section>

      <section className="card space-y-3">
        <h2 className="font-bold">5. 위치</h2>
        <label className="block">
          <span className="label">공개 주소 (동 단위까지만)</span>
          <input
            name="address_public"
            required
            defaultValue={listing?.address_public}
            className="input"
            placeholder="예) 대전 서구 도안동"
          />
        </label>
        <label className="block">
          <span className="label">상세 주소 (비공개)</span>
          <input
            name="address_detail"
            defaultValue={addressDetail}
            className="input"
            placeholder="예) ○○빌 302호 — 교대 요청을 수락한 상대에게만 보여요"
          />
        </label>
        <p className="text-sm text-slate-600">지도를 눌러 대략적인 위치를 찍어 주세요.</p>
        <MapView picker={{ value: pos, onPick: (lat, lng) => setPos({ lat, lng }) }} height={220} />
        <input type="hidden" name="lat" value={pos?.lat ?? ""} />
        <input type="hidden" name="lng" value={pos?.lng ?? ""} />
        {!pos && <p className="text-xs text-red-500">아직 위치를 찍지 않았어요.</p>}
      </section>

      <section className="card space-y-3">
        <h2 className="font-bold">6. 옵션</h2>
        <div className="grid grid-cols-3 gap-2 text-sm">
          {ROOM_OPTIONS.map((o) => (
            <label key={o} className="flex items-center gap-1.5">
              <input type="checkbox" name="options" value={o} defaultChecked={listing?.options?.includes(o)} />
              {o}
            </label>
          ))}
        </div>
      </section>

      <section className="card space-y-3 border-violet-200">
        <div>
          <h2 className="font-bold">살림살이 바통 (선택)</h2>
          <p className="text-xs text-slate-500">
            두고 가는 가구·가전이 있으면 골라 주세요. 매물에 <b className="text-violet-700">살림 무상 인계</b> 배지가 붙어요.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-2 text-sm">
          {HANDOVER_ITEMS.map((o) => (
            <label key={o} className="flex items-center gap-1.5">
              <input type="checkbox" name="options" value={o} defaultChecked={listing?.options?.includes(o)} />
              {o}
            </label>
          ))}
        </div>
      </section>

      <section className="card space-y-3">
        <h2 className="font-bold">7. 사진 {listing ? "추가" : ""} (최대 10장, 장당 5MB)</h2>
        <input
          name="photos"
          type="file"
          accept="image/*"
          multiple
          className="block w-full text-sm"
          onChange={(e) => {
            previews.forEach((p) => URL.revokeObjectURL(p));
            setPreviews(Array.from(e.target.files ?? []).map((f) => URL.createObjectURL(f)));
          }}
        />
        {previews.length > 0 && (
          <div className="grid grid-cols-4 gap-2">
            {previews.map((src) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={src} src={src} alt="" className="aspect-square rounded-lg object-cover" />
            ))}
          </div>
        )}
      </section>

      {shortLease && (
        <div role="alert" className="card border-2 border-amber-300 bg-amber-50 text-sm leading-relaxed text-amber-900">
          ⏰ <b>{SHORT_LEASE_MESSAGE}</b>
          <span className="mt-1 block text-xs text-amber-800">
            계약 만료일까지 {(leftDays ?? 0) <= 0 ? "기간이 지났거나 오늘이에요" : `${leftDays}일 남았어요`}. 남은 기간이 짧으면
            집주인과 정산·퇴실 일정을 먼저 맞춰 보세요.
          </span>
        </div>
      )}
      {state.error && <p className="card text-sm font-semibold text-red-600"><TriangleAlert className="mr-1 inline-block h-4 w-4 align-[-3px]" aria-hidden />{state.error}</p>}
      <button disabled={pending || !!dateError} className="btn-primary w-full py-3 text-base">
        {pending ? "저장 중…" : listing ? "수정 완료" : <>등록하고 실거주 인증하기<ChevronRight className="h-5 w-5" aria-hidden /></>}
      </button>
    </form>
  );
}
