"use server";

import { createClient as createStatelessClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { SUPABASE_ANON_KEY, SUPABASE_URL } from "@/lib/supabase/env";
import { DEMO_ACCOUNTS, DEMO_ADMIN_EMAIL, DEMO_MODE } from "@/lib/demo";

export type DemoResult = { ok: boolean; message: string };

function demoPassword() {
  // 서버 전용 환경변수 (브라우저로 노출되지 않음)
  return process.env.DEMO_ACCOUNT_PASSWORD ?? "";
}

function safePath(p: string) {
  return p.startsWith("/") && !p.startsWith("//") ? p : "/";
}

/** 데모 계정으로 즉시 전환. 성공하면 보던 화면으로 다시 이동, 실패하면 이유를 돌려준다. */
export async function demoLogin(email: string, currentPath: string): Promise<DemoResult> {
  if (!DEMO_MODE) return { ok: false, message: "데모 모드가 꺼져 있어요" };
  if (!DEMO_ACCOUNTS.some((a) => a.email === email)) return { ok: false, message: "데모 계정이 아니에요" };
  if (!demoPassword()) return { ok: false, message: "DEMO_ACCOUNT_PASSWORD 환경변수가 없어요" };

  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" });
  const { error } = await supabase.auth.signInWithPassword({ email, password: demoPassword() });
  if (error) return { ok: false, message: `데모 로그인 실패: ${error.message}` };
  revalidatePath("/", "layout");
  redirect(safePath(currentPath));
}

/**
 * 보고 있는 매물을 즉시 '관리자 승인' 처리 (실거주 인증 + 공개).
 * 현재 로그인한 계정은 그대로 두고, 서버 안에서만 쓰는 별도 세션으로 데모 관리자 권한을 사용한다.
 */
export async function demoApproveListing(listingId: string): Promise<DemoResult> {
  if (!DEMO_MODE) return { ok: false, message: "데모 모드가 꺼져 있어요" };
  if (!/^[0-9a-f-]{36}$/i.test(listingId)) return { ok: false, message: "매물 ID가 올바르지 않아요" };
  if (!demoPassword()) return { ok: false, message: "DEMO_ACCOUNT_PASSWORD 환경변수가 없어요" };

  const admin = createStatelessClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { error: loginError } = await admin.auth.signInWithPassword({
    email: DEMO_ADMIN_EMAIL,
    password: demoPassword(),
  });
  if (loginError) return { ok: false, message: `관리자 로그인 실패: ${loginError.message}` };

  const { error } = await admin.rpc("admin_force_approve_listing", { p_listing: listingId });
  // local: 이 임시 세션만 버린다 (발표자가 다른 창에서 관리자 계정으로 로그인해 있어도 영향 없음)
  await admin.auth.signOut({ scope: "local" });
  if (error) return { ok: false, message: error.message };

  revalidatePath("/", "layout");
  return { ok: true, message: "관리자 승인 완료! 매물이 '실거주 인증'으로 공개됐어요." };
}
