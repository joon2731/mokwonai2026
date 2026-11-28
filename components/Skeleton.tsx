import { KeyRound } from "lucide-react";
/**
 * 화면 전환 중에 보여주는 가벼운 스켈레톤 (loading.tsx 에서 사용).
 * 서버 데이터를 기다리는 동안 이전 화면에 멈춰 있지 않고, 바로 다음 화면의 뼈대를 보여준다.
 */

function Bar({ className = "" }: { className?: string }) {
  return <div className={`animate-pulse rounded-lg bg-slate-200 ${className}`} />;
}

/** 매물 카드 한 줄 모양 */
export function CardSkeleton() {
  return (
    <div className="card flex gap-3">
      <Bar className="h-20 w-20 shrink-0 rounded-xl" />
      <div className="flex-1 space-y-2 py-1">
        <Bar className="h-4 w-3/4" />
        <Bar className="h-3 w-1/2" />
        <Bar className="h-3 w-1/3" />
      </div>
    </div>
  );
}

/** 제목 + 카드 목록 (찜·채팅·교대·마이 목록 화면) */
export function ListPageSkeleton({ title, rows = 4 }: { title: string; rows?: number }) {
  return (
    <main className="space-y-4 p-4" aria-busy="true" aria-label={`${title} 불러오는 중`}>
      <h1 className="text-xl font-extrabold">{title}</h1>
      <div className="space-y-2">
        {Array.from({ length: rows }, (_, i) => (
          <CardSkeleton key={i} />
        ))}
      </div>
    </main>
  );
}

/** 홈: 헤더 + 학교 필터 + 지도 + 매물 목록 */
export function HomeSkeleton() {
  return (
    <main className="space-y-3 p-4" aria-busy="true" aria-label="매물 불러오는 중">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-extrabold">
            <span className="inline-flex items-center gap-1.5">방바통 <KeyRound className="h-6 w-6 text-blue-600" strokeWidth={2.4} aria-hidden /></span>
          </h1>
          <p className="text-xs text-slate-500">남은 계약, 다음 사람에게 바통 터치</p>
        </div>
        <Bar className="h-10 w-24 rounded-xl" />
      </header>
      <Bar className="h-[58px] w-full rounded-2xl" />
      <Bar className="h-[260px] w-full rounded-2xl" />
      <div className="space-y-2">
        <Bar className="h-4 w-24" />
        {Array.from({ length: 3 }, (_, i) => (
          <CardSkeleton key={i} />
        ))}
      </div>
    </main>
  );
}

/** 매물·교대 상세: 큰 사진(선택) + 정보 카드 */
export function DetailSkeleton({ photo = true }: { photo?: boolean }) {
  return (
    <main className="space-y-4 pb-6" aria-busy="true" aria-label="불러오는 중">
      {photo && <Bar className="aspect-[4/3] w-full rounded-none" />}
      <div className="space-y-4 p-4">
        <Bar className="h-6 w-2/3" />
        <Bar className="h-4 w-1/3" />
        <div className="card space-y-3">
          {Array.from({ length: 5 }, (_, i) => (
            <div key={i} className="flex justify-between gap-4">
              <Bar className="h-3 w-20" />
              <Bar className="h-3 w-28" />
            </div>
          ))}
        </div>
        <Bar className="h-32 w-full rounded-2xl" />
      </div>
    </main>
  );
}

/** 채팅방: 헤더 + 말풍선 몇 개 + 입력창 */
export function ChatRoomSkeleton() {
  return (
    <main className="flex h-[calc(100dvh-5rem)] flex-col" aria-busy="true" aria-label="대화 불러오는 중">
      <div className="flex items-center gap-2 border-b bg-white p-3">
        <Bar className="h-5 w-5" />
        <Bar className="h-5 w-32" />
      </div>
      <div className="flex-1 space-y-3 bg-slate-50 p-3">
        <Bar className="h-9 w-2/3 rounded-2xl" />
        <Bar className="ml-auto h-9 w-1/2 rounded-2xl" />
        <Bar className="h-9 w-3/5 rounded-2xl" />
        <Bar className="ml-auto h-9 w-2/5 rounded-2xl" />
      </div>
      <div className="flex gap-2 bg-white p-2">
        <Bar className="h-10 flex-1 rounded-xl" />
        <Bar className="h-10 w-14 rounded-xl" />
      </div>
    </main>
  );
}
