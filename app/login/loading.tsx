/** 로그인 화면은 가벼워서 빈 배경만 잠깐 보여준다 (홈 스켈레톤이 비치지 않게) */
export default function Loading() {
  return <main className="min-h-[60dvh]" aria-busy="true" />;
}
