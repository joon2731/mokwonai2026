import { Suspense } from "react";
import { DEMO_MODE } from "@/lib/demo";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { getSessionProfile } from "@/lib/supabase/server";
import DemoToolbarClient from "./DemoToolbarClient";

/** NEXT_PUBLIC_DEMO_MODE=true 일 때만 렌더링되는 시연용 플로팅 패널 */
export default async function DemoToolbar() {
  if (!DEMO_MODE || !isSupabaseConfigured) return null;
  const { user, profile } = await getSessionProfile();
  return (
    <Suspense fallback={null}>
      <DemoToolbarClient
        currentEmail={user?.email ?? null}
        currentNickname={profile?.nickname ?? null}
        isAdmin={profile?.role === "admin"}
      />
    </Suspense>
  );
}
