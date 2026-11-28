// 공모전 발표·시연용 데모 모드 설정.
// NEXT_PUBLIC_DEMO_MODE=true 일 때만 데모 툴바가 보이고 데모 액션이 동작한다.

export const DEMO_MODE = process.env.NEXT_PUBLIC_DEMO_MODE === "true";

/** 원클릭 전환 대상 데모 계정 (supabase/seed.sql 과 일치) */
export const DEMO_ACCOUNTS = [
  { email: "owner@demo.test", label: "양도인 A", icon: "owner" },
  { email: "seeker@demo.test", label: "입주 희망자 B", icon: "seeker" },
  { email: "admin@demo.test", label: "관리자", icon: "admin" },
] as const;

export const DEMO_ADMIN_EMAIL = "admin@demo.test";
