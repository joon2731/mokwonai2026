import type { SupabaseClient } from "@supabase/supabase-js";
import { ACTIVE_LISTING_STATUSES, MAX_ACTIVE_LISTINGS } from "@/lib/types";

/** 내 활성 매물 수와 남은 슬롯 (실거주자 보호 정책: 계정당 최대 2개) */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function getListingQuota(supabase: SupabaseClient<any, any, any>, userId: string) {
  const { count } = await supabase
    .from("listings")
    .select("id", { count: "exact", head: true })
    .eq("owner_id", userId)
    .in("status", ACTIVE_LISTING_STATUSES);
  const used = count ?? 0;
  return { used, max: MAX_ACTIVE_LISTINGS, full: used >= MAX_ACTIVE_LISTINGS };
}
