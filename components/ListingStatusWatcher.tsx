"use client";

import { useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

/**
 * 매물 상태(active ↔ matched ↔ closed)가 바뀌면 현재 화면을 서버에서 다시 그린다.
 * 예) 다른 사람과 교대가 성사·취소되면 채팅방의 "교대 요청하기" 버튼/안내 배너가 즉시 바뀐다.
 */
export default function ListingStatusWatcher({ listingId }: { listingId: string }) {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);

  useEffect(() => {
    const channel = supabase
      .channel(`listing-status:${listingId}`)
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "listings", filter: `id=eq.${listingId}` },
        () => router.refresh(),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [supabase, listingId, router]);

  return null;
}
