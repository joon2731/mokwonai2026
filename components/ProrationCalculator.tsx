"use client";

import { Calculator, Wallet } from "lucide-react";
import { useMemo, useState } from "react";
import type { DealType } from "@/lib/types";
import { kstToday, toDateString } from "@/lib/format";

const won = (n: number) => `${Math.round(n).toLocaleString()}원`;

/** 일할 계산: 입주일이 속한 달을 총 일수 기준으로 나눠 양도인/입주자 부담액을 계산한다. */
export function prorate(monthlyWon: number, moveIn: Date) {
  const daysInMonth = new Date(moveIn.getFullYear(), moveIn.getMonth() + 1, 0).getDate();
  const ownerDays = moveIn.getDate() - 1; // 1일 ~ 입주 전날
  const seekerDays = daysInMonth - ownerDays; // 입주일 ~ 말일
  return {
    daysInMonth,
    ownerDays,
    seekerDays,
    owner: (monthlyWon * ownerDays) / daysInMonth,
    seeker: (monthlyWon * seekerDays) / daysInMonth,
  };
}

/** 교대 상세 페이지의 월세·관리비 일할 정산 계산기 (값은 만원 단위로 받는다) */
export default function ProrationCalculator({
  dealType,
  deposit,
  monthlyRent,
  maintenanceFee,
  moveInDate,
}: {
  dealType: DealType;
  deposit: number;
  monthlyRent: number;
  maintenanceFee: number;
  moveInDate: string | null;
}) {
  const [date, setDate] = useState(moveInDate ?? toDateString(kstToday()));
  const [rent, setRent] = useState(monthlyRent);
  const [fee, setFee] = useState(maintenanceFee);

  const result = useMemo(() => {
    const d = new Date(date + "T00:00:00");
    if (isNaN(d.getTime())) return null;
    const r = prorate(rent * 10000, d);
    const f = prorate(fee * 10000, d);
    return { r, f, month: d.getMonth() + 1 };
  }, [date, rent, fee]);

  return (
    <details className="card">
      <summary className="flex cursor-pointer items-center gap-1.5 font-bold"><Calculator className="h-4 w-4 text-slate-500" aria-hidden />월세·관리비 일할 계산기</summary>
      <div className="mt-3 space-y-3 text-sm">
        <div className="grid grid-cols-3 gap-2">
          <label className="col-span-3 block">
            <span className="label">입주(교대) 날짜{moveInDate ? " — 확정된 입주일" : ""}</span>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="input" />
          </label>
          <label className="block">
            <span className="label">월세(만원)</span>
            <input type="number" min={0} value={rent} onChange={(e) => setRent(Number(e.target.value) || 0)} className="input" />
          </label>
          <label className="block">
            <span className="label">관리비(만원)</span>
            <input type="number" min={0} value={fee} onChange={(e) => setFee(Number(e.target.value) || 0)} className="input" />
          </label>
          <div className="block">
            <span className="label">보증금</span>
            <p className="py-2.5 font-semibold">{deposit.toLocaleString()}만원</p>
          </div>
        </div>

        {result && (
          <>
            <p className="text-xs text-slate-500">
              {result.month}월은 {result.r.daysInMonth}일 · 양도인 {result.r.ownerDays}일 (1일~입주 전날) / 입주자{" "}
              {result.r.seekerDays}일 (입주일~말일)
            </p>
            <table className="w-full text-sm">
              <thead>
                <tr className="text-xs text-slate-500">
                  <th className="text-left font-normal"></th>
                  <th className="text-right font-normal">양도인 부담</th>
                  <th className="text-right font-normal">입주자 부담</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <tr>
                  <td className="py-1.5">월세</td>
                  <td className="text-right">{won(result.r.owner)}</td>
                  <td className="text-right">{won(result.r.seeker)}</td>
                </tr>
                <tr>
                  <td className="py-1.5">관리비</td>
                  <td className="text-right">{won(result.f.owner)}</td>
                  <td className="text-right">{won(result.f.seeker)}</td>
                </tr>
                <tr className="font-extrabold text-brand-700">
                  <td className="py-1.5">합계</td>
                  <td className="text-right">{won(result.r.owner + result.f.owner)}</td>
                  <td className="text-right">{won(result.r.seeker + result.f.seeker)}</td>
                </tr>
              </tbody>
            </table>
            <p className="rounded-xl bg-slate-50 p-2 text-xs leading-relaxed text-slate-600">
              <Wallet className="mr-1 inline-block h-4 w-4 align-[-3px]" aria-hidden />보증금 {deposit.toLocaleString()}만원:{" "}
              {dealType === "transfer"
                ? "계약 승계라서 새 입주자는 집주인에게 보증금을 내고, 집주인이 양도인에게 기존 보증금을 돌려줘요."
                : "전대라서 새 입주자가 양도인(기존 세입자)에게 보증금을 내요. 반환 시기와 방법을 전대차 계약서에 꼭 적으세요."}
              <br />
              이미 이번 달 월세를 양도인이 전부 냈다면, 입주자가 양도인에게 &apos;입주자 부담&apos; 금액을 돌려주면 돼요.
              공과금(전기·가스)은 교대 당일 계량기 숫자를 사진으로 남겨 사용량대로 나누는 걸 추천해요.
            </p>
          </>
        )}
      </div>
    </details>
  );
}
