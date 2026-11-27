import { cache } from "react";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { SUPABASE_ANON_KEY, SUPABASE_URL } from "./env";

/** 서버 컴포넌트 / Server Action / Route Handler 용 Supabase 클라이언트 */
export async function createClient() {
  const cookieStore = await cookies();
  return createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options),
          );
        } catch {
          // 서버 컴포넌트에서 호출되면 쿠키를 쓸 수 없다. 세션 갱신은 middleware가 맡는다.
        }
      },
    },
  });
}

/**
 * 로그인한 사용자 (프로필 조회 없음).
 * React cache 로 한 요청 안에서는 한 번만 Supabase Auth 에 묻는다
 * (레이아웃의 시연 툴바와 페이지가 같은 결과를 함께 쓴다).
 */
export const getSessionUser = cache(async () => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return { supabase, user };
});

/** 로그인한 사용자와 프로필. 로그인 안 했으면 user=null. 프로필이 필요한 화면에서만 쓴다. */
export const getSessionProfile = cache(async () => {
  const { supabase, user } = await getSessionUser();
  if (!user) return { supabase, user: null, profile: null };
  const { data: profile } = await supabase
    .from("profiles")
    .select("id, nickname, verified_at, role")
    .eq("id", user.id)
    .single();
  return { supabase, user, profile };
});
