"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";
import { DEFAULT_RADIUS, RADIUS_OPTIONS, UNIVERSITIES } from "@/lib/universities";

/** 홈 상단: 학교 선택 + 반경 칩. 선택값은 URL(?uni=&radius=)에 저장돼 다른 필터와 함께 유지된다. */
export default function CampusFilter() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();
  const uni = searchParams.get("uni") ?? "";
  const radius = searchParams.get("radius") ?? DEFAULT_RADIUS;

  function update(next: { uni?: string; radius?: string }) {
    const params = new URLSearchParams(searchParams.toString());
    const nextUni = next.uni ?? uni;
    if (nextUni) {
      params.set("uni", nextUni);
      params.set("radius", next.radius ?? radius);
    } else {
      params.delete("uni");
      params.delete("radius");
    }
    startTransition(() => router.replace(`${pathname}?${params.toString()}`, { scroll: false }));
  }

  return (
    <section className={`card space-y-2 p-3 ${pending ? "opacity-70" : ""}`}>
      <label className="flex items-center gap-2">
        <span className="shrink-0 text-sm font-bold">🎓 학교 주변</span>
        <select
          value={uni}
          onChange={(e) => update({ uni: e.target.value, radius: e.target.value ? radius : undefined })}
          className="input py-2"
          aria-label="학교 선택"
        >
          <option value="">학교를 선택하세요 (전체 지역)</option>
          {UNIVERSITIES.map((u) => (
            <option key={u.id} value={u.id}>
              {u.name}
            </option>
          ))}
        </select>
      </label>
      {uni && (
        <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5" role="radiogroup" aria-label="반경 선택">
          {RADIUS_OPTIONS.map((r) => {
            const active = r.value === radius;
            return (
              <button
                key={r.value}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => update({ radius: r.value })}
                className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-semibold ${
                  active ? "border-brand-600 bg-brand-600 text-white" : "border-gray-200 bg-white text-gray-600"
                }`}
              >
                {r.label}
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
