"use client";

import dynamic from "next/dynamic";

// Leaflet 은 브라우저에서만 동작하므로 서버 렌더링을 끈다.
const MapView = dynamic(() => import("./LeafletMap"), {
  ssr: false,
  loading: () => (
    <div className="flex h-[260px] items-center justify-center rounded-2xl border border-slate-200/80 bg-slate-100 text-sm text-slate-400">
      지도를 불러오는 중…
    </div>
  ),
});

export default MapView;
export type { MapPoint } from "./LeafletMap";
