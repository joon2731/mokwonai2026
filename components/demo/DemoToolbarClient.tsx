"use client";

import { useState, useTransition } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { demoApproveListing, demoLogin } from "@/app/demo/actions";
import { DEMO_ACCOUNTS } from "@/lib/demo";

const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";

export default function DemoToolbarClient({
  currentEmail,
  currentNickname,
  isAdmin,
}: {
  currentEmail: string | null;
  currentNickname: string | null;
  isAdmin: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // 지금 보고 있는 매물: /listings/{id}, /listings/{id}/edit, /me/verify?listing={id}
  const listingId =
    pathname.match(new RegExp(`^/listings/(${UUID})`, "i"))?.[1] ??
    (pathname === "/me/verify" ? searchParams.get("listing") : null);

  const currentPath = pathname + (searchParams.size ? `?${searchParams.toString()}` : "");

  return (
    // 화면 오른쪽 가장자리 세로 가운데: 하단 탭바·채팅 입력창·매물 상세 하단 버튼과 겹치지 않는 위치
    <div className="fixed right-0 top-1/2 z-[1100] flex -translate-y-1/2 items-center gap-2">
      {open && (
        <div className="max-h-[70dvh] w-64 max-w-[calc(100vw-3rem)] space-y-3 overflow-y-auto rounded-2xl border border-gray-200 bg-white/95 p-3 text-sm shadow-xl backdrop-blur">
          <div className="flex items-center justify-between">
            <p className="font-extrabold">🎬 시연 모드</p>
            <button type="button" onClick={() => setOpen(false)} className="text-gray-400" aria-label="닫기">
              ✕
            </button>
          </div>

          <p className="rounded-lg bg-gray-50 px-2 py-1.5 text-xs">
            현재:{" "}
            {currentEmail ? (
              <b>
                {currentNickname} {isAdmin && "(관리자)"}
              </b>
            ) : (
              <span className="text-gray-500">로그인 안 함</span>
            )}
          </p>

          <div className="space-y-1">
            <p className="text-xs font-semibold text-gray-500">원클릭 계정 전환</p>
            <div className="grid grid-cols-3 gap-1">
              {DEMO_ACCOUNTS.map((a) => {
                const active = a.email === currentEmail;
                return (
                  <button
                    key={a.email}
                    type="button"
                    disabled={pending || active}
                    onClick={() => {
                      setMessage(null);
                      startTransition(async () => {
                        const r = await demoLogin(a.email, currentPath);
                        if (r && !r.ok) setMessage({ ok: false, text: r.message });
                      });
                    }}
                    className={`rounded-lg border px-1 py-1.5 text-xs leading-tight ${
                      active ? "border-brand-500 bg-brand-50 font-bold text-brand-700" : "border-gray-200 bg-white"
                    }`}
                  >
                    <span className="block text-base">{a.icon}</span>
                    {a.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1">
            <p className="text-xs font-semibold text-gray-500">시연 단축 기능</p>
            <button
              type="button"
              disabled={pending || !listingId}
              onClick={() => {
                if (!listingId) return;
                setMessage(null);
                startTransition(async () => {
                  const r = await demoApproveListing(listingId);
                  setMessage({ ok: r.ok, text: r.message });
                  // 승인 전엔 '찾을 수 없는 페이지'였던 화면도 새로 그려지도록 전체 새로고침
                  if (r.ok) setTimeout(() => window.location.reload(), 800);
                });
              }}
              className="btn-primary w-full py-2 text-xs"
            >
              ✅ 이 매물 즉시 관리자 승인
            </button>
            {!listingId && <p className="text-[11px] text-gray-400">매물 상세나 인증 화면에서 쓸 수 있어요.</p>}
          </div>

          {pending && <p className="text-xs text-gray-500">처리 중…</p>}
          {message && (
            <p className={`text-xs font-semibold ${message.ok ? "text-green-700" : "text-red-600"}`}>{message.text}</p>
          )}
        </div>
      )}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={open ? "시연 모드 닫기" : "시연 모드 열기"}
        title={currentNickname ? `시연: ${currentNickname}` : "시연 모드"}
        className="flex flex-col items-center gap-1 rounded-l-xl bg-gray-900/90 px-1.5 py-2.5 text-[11px] font-bold text-white shadow-lg [writing-mode:vertical-rl]"
      >
        <span className="[writing-mode:horizontal-tb]">🎬</span>
        {open ? "닫기" : "시연"}
      </button>
    </div>
  );
}
