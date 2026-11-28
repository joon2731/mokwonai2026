"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";
import { ChevronDown, GraduationCap, SlidersHorizontal } from "lucide-react";
import { DEFAULT_RADIUS, RADIUS_OPTIONS, UNIVERSITIES } from "@/lib/universities";

/** 대학가 학기 빠른 칩 → 남은 기간(remaining) 필터 값 */
const SEMESTER_CHIPS = [
  { value: "0-2", label: "방학 단기 ~2개월" },
  { value: "3-6", label: "한 학기 3~6개월" },
  { value: "6+", label: "장기 잔여 6개월+" },
] as const;

/** 상세 필터로 쓰는 URL 쿼리 키 (학교·반경은 위쪽 줄에서 따로 다룬다) */
const DETAIL_KEYS = ["deal", "maxDeposit", "maxRent", "remaining", "availableBy", "verified"] as const;

/**
 * 홈 지도 위의 통합 검색·필터 패널.
 * - 1줄: 학교 선택 + [필터 ▾] 버튼 (적용 중인 상세 필터 개수 배지)
 * - 학교를 고르면: 반경 칩 (500m / 1km / 2km / 전체)
 * - [필터] 를 누르면: 거래 유형·보증금·월세·남은 기간·입주 가능일·실거주 인증
 * 모든 값은 URL 쿼리(?uni=&radius=&deal=…)에 저장되고, 서버(app/page.tsx)가 그 값으로 매물을 거른다.
 */
export default function HomeFilterPanel() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);

  const uni = searchParams.get("uni") ?? "";
  const radius = searchParams.get("radius") ?? DEFAULT_RADIUS;
  const get = (k: string) => searchParams.get(k) ?? "";
  const activeCount = DETAIL_KEYS.filter((k) => !!searchParams.get(k)).length;

  function navigate(params: URLSearchParams) {
    const qs = params.toString();
    startTransition(() => router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false }));
  }

  function updateCampus(next: { uni?: string; radius?: string }) {
    const params = new URLSearchParams(searchParams.toString());
    const nextUni = next.uni ?? uni;
    if (nextUni) {
      params.set("uni", nextUni);
      params.set("radius", next.radius ?? radius);
    } else {
      params.delete("uni");
      params.delete("radius");
    }
    navigate(params);
  }

  /** 상세 필터 적용: 학교·반경은 그대로 두고 상세 조건만 바꾼다 */
  function applyDetail(form: HTMLFormElement) {
    const data = new FormData(form);
    const params = new URLSearchParams(searchParams.toString());
    for (const k of DETAIL_KEYS) {
      const v = String(data.get(k) ?? "").trim();
      if (v) params.set(k, v);
      else params.delete(k);
    }
    navigate(params);
    setOpen(false);
  }

  /** 학기 칩: 누르면 남은 기간 필터 적용, 이미 켜진 칩을 다시 누르면 해제 */
  function toggleSemester(value: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (params.get("remaining") === value) params.delete("remaining");
    else params.set("remaining", value);
    navigate(params);
  }

  /** 상세 필터만 초기화 (선택한 학교·반경은 유지) */
  function resetDetail() {
    const params = new URLSearchParams(searchParams.toString());
    DETAIL_KEYS.forEach((k) => params.delete(k));
    navigate(params);
  }

  return (
    <section className={`card space-y-2 p-2.5 transition-opacity ${pending ? "opacity-70" : ""}`}>
      {/* 1줄: 학교 선택 + 필터 버튼 */}
      <div className="flex items-center gap-2">
        <label className="relative min-w-0 flex-1">
          <GraduationCap
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
            aria-hidden
          />
          <select
            value={uni}
            onChange={(e) => updateCampus({ uni: e.target.value, radius: e.target.value ? radius : undefined })}
            className="input truncate py-2 pl-8 pr-2 text-sm"
            aria-label="학교 선택"
          >
            <option value="">전체 지역</option>
            {UNIVERSITIES.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-controls="home-detail-filter"
          className={`flex shrink-0 items-center gap-1 rounded-xl border px-3 py-2 text-sm font-bold ${
            activeCount || open ? "border-blue-600 bg-blue-50 text-blue-700" : "border-slate-200 bg-white text-slate-700"
          }`}
        >
          <SlidersHorizontal className="h-4 w-4" aria-hidden />
          필터
          {activeCount > 0 && (
            <span className="rounded-full bg-blue-600 px-1.5 text-[11px] leading-5 text-white">{activeCount}</span>
          )}
          <ChevronDown className={`h-3.5 w-3.5 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
        </button>
      </div>

      {/* 학교를 고르면: 반경 칩 */}
      {uni && (
        <div className="no-scrollbar flex gap-1.5 overflow-x-auto" role="radiogroup" aria-label="반경 선택">
          {RADIUS_OPTIONS.map((r) => {
            const active = r.value === radius;
            return (
              <button
                key={r.value}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => updateCampus({ radius: r.value })}
                className={`shrink-0 rounded-full border px-3 py-1 text-xs font-semibold ${
                  active ? "border-blue-600 bg-blue-600 text-white" : "border-slate-200 bg-white text-slate-600"
                }`}
              >
                {r.label}
              </button>
            );
          })}
        </div>
      )}

      {/* 대학가 학기 빠른 칩 (남은 기간 필터와 연결) */}
      <div className="no-scrollbar flex gap-1.5 overflow-x-auto" role="group" aria-label="학기 기간 빠른 선택">
        {SEMESTER_CHIPS.map((c) => {
          const active = get("remaining") === c.value;
          return (
            <button
              key={c.value}
              type="button"
              aria-pressed={active}
              onClick={() => toggleSemester(c.value)}
              className={`shrink-0 rounded-full border px-3 py-1 text-xs font-semibold ${
                active ? "border-slate-900 bg-slate-900 text-white" : "border-slate-200 bg-slate-50 text-slate-600"
              }`}
            >
              {c.label}
            </button>
          );
        })}
      </div>

      {/* 상세 필터 (접이식) */}
      {open && (
        <form
          id="home-detail-filter"
          // URL 이 바뀌면(초기화 등) 입력칸 기본값도 새로 맞춘다
          key={searchParams.toString()}
          onSubmit={(e) => {
            e.preventDefault();
            applyDetail(e.currentTarget);
          }}
          className="grid grid-cols-2 gap-x-2 gap-y-2.5 border-t border-slate-100 pt-2.5 text-sm"
        >
          <label className="col-span-2">
            <span className="label">거래 유형</span>
            <select name="deal" defaultValue={get("deal")} className="input py-2">
              <option value="">전체</option>
              <option value="transfer">계약 승계 (양도)</option>
              <option value="sublease">전대 (재임대)</option>
            </select>
          </label>
          <label>
            <span className="label">보증금 최대 (만원)</span>
            <input name="maxDeposit" type="number" min={0} inputMode="numeric" defaultValue={get("maxDeposit")} className="input py-2" />
          </label>
          <label>
            <span className="label">월세 최대 (만원)</span>
            <input name="maxRent" type="number" min={0} inputMode="numeric" defaultValue={get("maxRent")} className="input py-2" />
          </label>
          <label>
            <span className="label">남은 기간</span>
            <select name="remaining" defaultValue={get("remaining")} className="input py-2">
              <option value="">전체</option>
              <option value="0-2">방학 단기 ~2개월</option>
              <option value="1-3">1~3개월</option>
              <option value="3-6">3~6개월</option>
              <option value="6-12">6~12개월</option>
              <option value="6+">6개월 이상</option>
              <option value="12+">1년 이상</option>
            </select>
          </label>
          <label>
            <span className="label">이 날짜까지 입주 가능</span>
            <input name="availableBy" type="date" defaultValue={get("availableBy")} className="input py-2" />
          </label>
          <label className="col-span-2 flex items-center gap-2">
            <input name="verified" type="checkbox" value="1" defaultChecked={get("verified") === "1"} />
            실거주 인증 매물만 보기
          </label>
          <div className="col-span-2 flex gap-2">
            <button className="btn-primary flex-1 py-2">검색</button>
            <button type="button" onClick={resetDetail} className="btn-outline py-2" disabled={activeCount === 0}>
              초기화
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
