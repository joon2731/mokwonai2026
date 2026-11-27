import { HomeSkeleton } from "@/components/Skeleton";

/** 홈 화면 이동 중 스켈레톤 (하위 라우트에 loading.tsx 가 없으면 이 화면이 쓰인다) */
export default function Loading() {
  return <HomeSkeleton />;
}
