"use client";

/** 채팅 입력창 위 빠른 질문 칩 — 누르면 입력창에 문장이 채워진다 (보내기 전에 고칠 수 있게) */
export const QUICK_QUESTIONS = [
  "집주인분과 계약 승계/전대 사전 협의가 되셨나요?",
  "관리비에 수도·인터넷·난방비가 포함되어 있나요?",
  "이번 주 중에 직접 방 보러 갈 수 있을까요?",
  "보증금이나 월세 조건 조율이 가능할까요?",
];

export default function QuickQuestions({ onPick }: { onPick: (text: string) => void }) {
  return (
    <div className="no-scrollbar flex gap-1.5 overflow-x-auto border-t bg-white px-2 pt-2" aria-label="빠른 질문">
      {QUICK_QUESTIONS.map((q) => (
        <button
          key={q}
          type="button"
          onClick={() => onPick(q)}
          className="shrink-0 whitespace-nowrap rounded-full border border-brand-100 bg-brand-50 px-3 py-1.5 text-xs font-semibold text-brand-700 hover:bg-brand-100"
        >
          {q}
        </button>
      ))}
    </div>
  );
}
