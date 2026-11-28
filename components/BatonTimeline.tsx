import { batonTimeline, formatDate } from "@/lib/format";

/**
 * 계약 바통 타임라인: 표준 계약 기간(12/24개월) 중
 * 기존 세입자가 이미 산 구간(회색)과 내가 이어받을 잔여 구간(파랑/주황)을 한 줄 바로 보여준다.
 *
 * - compact: 매물 카드용 얇은 한 줄 바
 * - full   : 매물 상세 상단용 카드 (바통 넘기는 날 · 만료일 표기)
 */
export default function BatonTimeline({
  leaseEnd,
  availableFrom,
  dealType,
  variant = "compact",
}: {
  leaseEnd: string;
  availableFrom?: string | null;
  dealType: "transfer" | "sublease";
  variant?: "compact" | "full";
}) {
  const t = batonTimeline(leaseEnd, availableFrom);
  const pastPct = Math.round((1 - t.mineRatio) * 100);
  const mineColor = dealType === "transfer" ? "bg-blue-500" : "bg-amber-500";
  const dotColor = dealType === "transfer" ? "border-blue-600" : "border-amber-600";
  const mineText = dealType === "transfer" ? "text-blue-700" : "text-amber-700";
  const remainingText = t.remainingMonths < 1 ? "1개월 미만" : `${t.remainingMonths}개월`;

  const bar = (h: string) => (
    <div className={`relative ${h} w-full rounded-full bg-slate-200`} role="img"
      aria-label={`표준 ${t.termMonths}개월 계약 중 남은 ${remainingText}을 이어받아요 (만료 ${t.endLabel})`}>
      <div className={`absolute inset-y-0 right-0 rounded-full ${mineColor}`} style={{ width: `${100 - pastPct}%` }} />
      {/* 바통 넘기는 지점 */}
      <span
        className={`absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-[2.5px] bg-white ${dotColor}`}
        style={{ left: `${Math.min(97, Math.max(3, pastPct))}%` }}
      />
    </div>
  );

  if (variant === "compact") {
    return (
      <div className="flex items-center gap-2 pt-1">
        <div className="flex-1">{bar("h-1.5")}</div>
        <span className="shrink-0 text-[10px] font-semibold text-slate-500">~{t.endLabel}</span>
      </div>
    );
  }

  return (
    <section className="card space-y-3">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="font-bold">계약 바통 타임라인</h2>
        <span className="text-xs text-slate-500">표준 {t.termMonths}개월 계약 기준</span>
      </div>
      {bar("h-2.5")}
      <div className="flex justify-between gap-2 text-xs">
        <div>
          <p className="font-semibold text-slate-500">기존 세입자 거주</p>
          <p className="text-slate-400">약 {t.termMonths - Math.min(t.termMonths, t.remainingMonths)}개월 지남</p>
        </div>
        <div className="text-right">
          <p className={`font-bold ${mineText}`}>내가 이어받는 {remainingText}</p>
          <p className="text-slate-500">
            {formatDate(t.startDate)} → {formatDate(leaseEnd)}
          </p>
        </div>
      </div>
      <p className="rounded-xl bg-slate-50 px-3 py-2 text-xs leading-relaxed text-slate-600">
        {dealType === "transfer"
          ? "계약 승계라서 남은 기간을 이어받은 뒤, 만료일에 집주인과 재계약 여부를 직접 정할 수 있어요."
          : "전대라서 만료일까지만 살 수 있어요. 더 살고 싶다면 집주인과 따로 계약해야 해요."}
      </p>
    </section>
  );
}
