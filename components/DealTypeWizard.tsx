"use client";

import { CircleCheck, Compass } from "lucide-react";
/** 매물 등록 첫 단계: 승계 vs 전대 자가진단 (O/X 한 문항) */
export default function DealTypeWizard({
  answer,
  onAnswer,
}: {
  answer: "yes" | "no" | null;
  onAnswer: (a: "yes" | "no") => void;
}) {
  return (
    <div className="space-y-2 rounded-xl border border-brand-100 bg-brand-50 p-3">
      <p className="text-xs font-bold text-brand-700"><Compass className="mr-1 inline-block h-4 w-4 align-[-3px]" aria-hidden />거래 유형 자가진단</p>
      <p className="text-sm font-semibold leading-relaxed">
        집주인과 기존 계약을 종료하고, 새 세입자가 집주인과 <u>직접 새로 계약</u>하기로 협의하셨나요?
      </p>
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => onAnswer("yes")}
          className={`rounded-xl border-2 px-3 py-2 text-left text-sm ${
            answer === "yes" ? "border-green-500 bg-white font-bold" : "border-transparent bg-white"
          }`}
        >
          예
          <span className="block text-xs font-normal text-slate-500">→ 계약 승계 (추천)</span>
        </button>
        <button
          type="button"
          onClick={() => onAnswer("no")}
          className={`rounded-xl border-2 px-3 py-2 text-left text-sm ${
            answer === "no" ? "border-amber-500 bg-white font-bold" : "border-transparent bg-white"
          }`}
        >
          아니오
          <span className="block text-xs font-normal text-slate-500">내 계약은 유지하고 세입자만 새로 구해요 → 전대</span>
        </button>
      </div>
      {answer === "yes" && (
        <p className="text-xs text-green-700">
          <CircleCheck className="mr-1 inline-block h-4 w-4 align-[-3px]" aria-hidden /><b>계약 승계</b>를 선택했어요. 새 입주자가 집주인과 직접 계약해서 보증금 분쟁 위험이 가장 낮아요.
        </p>
      )}
      {!answer && <p className="text-xs text-slate-500">잘 모르겠으면 위 질문에 답해 보세요. 아래에서 직접 골라도 돼요.</p>}
    </div>
  );
}
