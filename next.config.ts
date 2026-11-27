import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // 매물 사진·인증 서류 업로드를 Server Action으로 받기 때문에 기본 1MB 제한을 늘린다.
    serverActions: { bodySizeLimit: "25mb" },
  },
  images: { unoptimized: true },
  // 개발 서버의 "N" 표시가 모바일 화면에서 하단 탭바(홈)를 가려 리허설에 방해되므로 끈다
  devIndicators: false,
};

export default nextConfig;
