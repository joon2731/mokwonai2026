import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import "./globals.css";
import TabBar from "@/components/TabBar";
import SetupNotice from "@/components/SetupNotice";
import DemoToolbar from "@/components/demo/DemoToolbar";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export const metadata: Metadata = {
  title: "방바통 — 자취방 교대 매칭",
  description: "계약이 남은 자취방을 실거주자끼리 직접 넘기고 받는 교대 매칭 서비스",
  manifest: "/manifest.webmanifest",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#1f63d6",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body className="min-h-dvh antialiased">
        <div className="mx-auto min-h-dvh max-w-md bg-slate-50 pb-20 shadow-sm">
          {isSupabaseConfigured ? children : <SetupNotice />}
        </div>
        <TabBar />
        {/* NEXT_PUBLIC_DEMO_MODE=true 일 때만 렌더링. 로그인 확인을 기다리느라 본문 표시가 늦어지지 않게 따로 스트리밍 */}
        <Suspense fallback={null}>
          <DemoToolbar />
        </Suspense>
      </body>
    </html>
  );
}
