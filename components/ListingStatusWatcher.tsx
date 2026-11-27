"use client";

import { useEffect, useMemo, useRef } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

/**
 * 매물 상태(active ↔ matched ↔ closed)가 바뀌면 현재 화면을 서버에서 다시 그린다.
 * 예) 다른 사람과 교대가 성사·취소되면 채팅방의 "교대 요청하기" 버튼/안내 배너가 즉시 바뀐다.
 */
export default function ListingStatusWatcher({ listingId, status }: { listingId: string; status: string }) {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  // 제목·가격 수정처럼 상태와 무관한 변경에는 화면 전체를 다시 그리지 않는다
  const lastStatus = useRef(status);
  useEffect(() => {
    lastStatus.current = status;
  }, [status]);

  useEffect(() => {
    const channel = supabase
      .channel(`listing-status:${listingId}`)
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "listings", filter: `id=eq.${listingId}` },
        (payload) => {
          const next = (payload.new as { status?: string } | null)?.status;
          if (!next || next === lastStatus.current) return;
          lastStatus.current = next;
          router.refresh();
        },
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [supabase, listingId, router]);

  return null;
}
