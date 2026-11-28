"use client";

import "leaflet/dist/leaflet.css";
import "leaflet.markercluster/dist/MarkerCluster.css";
import L from "leaflet";
// leaflet 이 window.L 을 만든 뒤에 불러와야 window.L.markerClusterGroup 이 붙는다 (import 순서 유지)
import "leaflet.markercluster";
import Link from "next/link";
import { Circle, MapContainer, Marker, TileLayer, Tooltip, useMap, useMapEvents } from "react-leaflet";
import { memo, useEffect, useRef, useState } from "react";
import { Building2, ChevronRight, X } from "lucide-react";

export interface MapPoint {
  id: string;
  lat: number;
  lng: number;
  /** 지도 핀에 쓰는 짧은 가격표 ("500만 / 45만") */
  label: string;
  verified?: boolean;
  /** 있으면 2단 핀: 위 [승계|전대] N개월 + 아래 가격 */
  deal?: "transfer" | "sublease";
  /** 2단 핀 윗줄에 쓰는 잔여 기간 ("4개월") */
  months?: string;
  /** 핀을 눌렀을 때 지도 아래에 뜨는 미리보기 카드 내용 (없으면 미리보기 없음) */
  preview?: {
    title: string;
    price: string;
    remaining: string;
    sub: string;
    photo: string | null;
  };
}

/** 학교 주변 필터: 학교 위치와 반경(m, null 이면 원 없음) */
export interface CampusFocus {
  name: string;
  lat: number;
  lng: number;
  radius: number | null;
}

// 기본 위치: 대전 서구 (목원대 인근)
export const DEFAULT_CENTER: [number, number] = [36.3275, 127.3387];

// lucide 아이콘 SVG (Leaflet divIcon 은 HTML 문자열이라 React 컴포넌트 대신 같은 모양의 SVG 를 직접 넣는다)
const svg = (inner: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;
const GRADUATION_CAP_SVG = svg(
  '<path d="M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z"/><path d="M22 10v6"/><path d="M6 12.5V16a6 3 0 0 0 12 0v-3.5"/>',
);
const MAP_PIN_SVG = svg(
  '<path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/>',
);

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

// 같은 가격표 아이콘은 한 번만 만들어 재사용 (마커 DOM 교체를 줄인다)
const iconCache = new Map<string, L.DivIcon>();
function priceIcon(p: MapPoint, selected?: boolean) {
  const key = `${p.verified ? 1 : 0}${selected ? 1 : 0}|${p.deal ?? ""}|${p.months ?? ""}|${p.label}`;
  let icon = iconCache.get(key);
  if (!icon) {
    let html: string;
    if (p.deal) {
      // 2단 말풍선: [승계] 4개월 / 500만 / 45만
      const cls = ["baton-pin", p.deal, selected && "selected"].filter(Boolean).join(" ");
      const tag = p.deal === "transfer" ? "승계" : "전대";
      html =
        `<span class="${cls}">` +
        `<span class="baton-pin-top"><b>${tag}</b>${escapeHtml(p.months ?? "")}</span>` +
        `<span class="baton-pin-body">${p.verified ? '<i class="baton-pin-dot" title="실거주 인증"></i>' : ""}${escapeHtml(p.label)}</span>` +
        `</span>`;
    } else {
      const cls = ["price-marker", p.verified && "verified", selected && "selected"].filter(Boolean).join(" ");
      html = `<span class="${cls}">${escapeHtml(p.label)}</span>`;
    }
    icon = L.divIcon({ html, className: "", iconSize: [0, 0] });
    iconCache.set(key, icon);
  }
  return icon;
}

const pinIcon = L.divIcon({
  html: `<span class="pin-marker">${MAP_PIN_SVG}여기</span>`,
  className: "",
  iconSize: [0, 0],
});

const campusIcon = L.divIcon({
  html: `<span class="campus-marker">${GRADUATION_CAP_SVG}</span>`,
  className: "",
  iconSize: [0, 0],
});

function FitBounds({ points }: { points: MapPoint[] }) {
  const map = useMap();
  // 표시하는 매물이 바뀔 때만 다시 맞춘다 (렌더마다 지도가 튀지 않게)
  const key = points.map((p) => p.id).join(",");
  useEffect(() => {
    if (points.length === 0) return;
    if (points.length === 1) {
      map.setView([points[0].lat, points[0].lng], 15);
      return;
    }
    map.fitBounds(L.latLngBounds(points.map((p) => [p.lat, p.lng])), { padding: [40, 40] });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, key]);
  return null;
}

/** 학교를 고르면 그 위치로 부드럽게 이동하고, 반경 원이 화면에 들어오게 맞춘다 */
function FlyToCampus({ campus, radius }: { campus: CampusFocus; radius: number | null }) {
  const map = useMap();
  useEffect(() => {
    if (radius) {
      const bounds = L.latLng(campus.lat, campus.lng).toBounds(radius * 2 * 1.15);
      map.flyToBounds(bounds, { duration: 0.8 });
    } else {
      map.flyTo([campus.lat, campus.lng], 14, { duration: 0.8 });
    }
  }, [map, campus.lat, campus.lng, radius]);
  return null;
}

function ClickToPick({ onPick }: { onPick: (lat: number, lng: number) => void }) {
  useMapEvents({
    click(e) {
      onPick(e.latlng.lat, e.latlng.lng);
    },
  });
  return null;
}

/** 지도 빈 곳을 누르면 선택 해제 */
function ClearOnMapClick({ onClear }: { onClear: () => void }) {
  useMapEvents({ click: onClear });
  return null;
}

/**
 * 매물 가격 핀 + 겹침 묶음(클러스터).
 * 가까이 붙은 핀은 숫자 원으로 묶이고, 숫자 원을 누르면 그 구역으로 확대된다.
 */
function PriceClusterLayer({
  points,
  selectedId,
  onSelect,
}: {
  points: MapPoint[];
  selectedId: string | null;
  onSelect: ((id: string) => void) | null;
}) {
  const map = useMap();
  const groupRef = useRef<L.MarkerClusterGroup | null>(null);
  const markersRef = useRef(new Map<string, { marker: L.Marker; point: MapPoint }>());
  const onSelectRef = useRef(onSelect);
  useEffect(() => {
    onSelectRef.current = onSelect;
  }, [onSelect]);

  // 클러스터 그룹은 지도당 한 번만 만든다
  useEffect(() => {
    // 플러그인은 전역 window.L 에 붙는다 (번들러가 import 한 L 과는 다른 객체일 수 있음)
    const GL = (window as unknown as { L: typeof L }).L;
    const group = GL.markerClusterGroup({
      showCoverageOnHover: false,
      maxClusterRadius: 48,
      spiderfyOnMaxZoom: true,
      zoomToBoundsOnClick: true,
      iconCreateFunction: (cluster) =>
        L.divIcon({ html: `<span class="cluster-marker">${cluster.getChildCount()}</span>`, className: "", iconSize: [0, 0] }),
    });
    map.addLayer(group);
    groupRef.current = group;
    return () => {
      map.removeLayer(group);
      groupRef.current = null;
    };
  }, [map]);

  // 매물 목록이 바뀔 때만 마커를 다시 만든다
  const key = points.map((p) => `${p.id}:${p.lat}:${p.lng}:${p.label}:${p.verified ? 1 : 0}:${p.deal ?? ""}:${p.months ?? ""}`).join("|");
  useEffect(() => {
    const group = groupRef.current;
    if (!group) return;
    group.clearLayers();
    markersRef.current.clear();
    const markers = points.map((p) => {
      const marker = L.marker([p.lat, p.lng], { icon: priceIcon(p) });
      marker.on("click", (e) => {
        L.DomEvent.stopPropagation(e);
        onSelectRef.current?.(p.id);
      });
      markersRef.current.set(p.id, { marker, point: p });
      return marker;
    });
    group.addLayers(markers);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  // 선택한 핀만 진하게 + 맨 위로
  useEffect(() => {
    markersRef.current.forEach(({ marker, point }, id) => {
      const selected = id === selectedId;
      marker.setIcon(priceIcon(point, selected));
      marker.setZIndexOffset(selected ? 1000 : 0);
    });
  }, [selectedId, key]);

  return null;
}

/** 핀을 눌렀을 때 지도 아래쪽에 뜨는 매물 요약 카드 */
function PreviewCard({ point, onClose }: { point: MapPoint; onClose: () => void }) {
  const p = point.preview!;
  return (
    <div className="absolute inset-x-2 bottom-2 z-[1001] flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-2.5 shadow-lg">
      <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-slate-100">
        {p.photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={p.photo} alt="" className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full items-center justify-center text-slate-300">
            <Building2 className="h-7 w-7" strokeWidth={1.5} aria-hidden />
          </div>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="whitespace-nowrap text-sm font-bold text-slate-900">{p.price}</p>
        <p className="truncate text-xs font-medium text-slate-700">{p.title}</p>
        <div className="mt-0.5 flex min-w-0 items-center gap-1">
          <span className="shrink-0 rounded-full bg-blue-50 px-1.5 py-px text-[10px] font-bold text-blue-700">{p.remaining}</span>
          <p className="truncate text-[11px] text-slate-500">{p.sub}</p>
        </div>
      </div>
      <Link
        href={`/listings/${point.id}`}
        className="inline-flex shrink-0 items-center rounded-xl bg-blue-600 py-2 pl-2.5 pr-1.5 text-xs font-bold text-white hover:bg-blue-700"
      >
        상세
        <ChevronRight className="h-4 w-4" aria-hidden />
      </Link>
      <button
        type="button"
        onClick={onClose}
        aria-label="미리보기 닫기"
        className="absolute -top-2.5 right-2 rounded-full border border-slate-200 bg-white p-1 text-slate-500 shadow-xs"
      >
        <X className="h-3.5 w-3.5" aria-hidden />
      </button>
    </div>
  );
}

function LeafletMap({
  points = [],
  height = 260,
  picker,
  linkToListing = true,
  campus,
}: {
  points?: MapPoint[];
  height?: number;
  /** 지도를 클릭해 위치를 고르는 모드 (매물 등록) */
  picker?: { value: { lat: number; lng: number } | null; onPick: (lat: number, lng: number) => void };
  /** 핀을 눌러 매물을 고를 수 있는지 (매물 상세의 위치 지도는 false) */
  linkToListing?: boolean;
  /** 학교 주변 필터: 학교 핀 + 반경 원 표시 */
  campus?: CampusFocus | null;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = points.find((p) => p.id === selectedId && p.preview) ?? null;

  const center: [number, number] = picker?.value
    ? [picker.value.lat, picker.value.lng]
    : campus
      ? [campus.lat, campus.lng]
      : points[0]
        ? [points[0].lat, points[0].lng]
        : DEFAULT_CENTER;

  return (
    <div style={{ height }} className="relative overflow-hidden rounded-2xl border border-slate-200/80 shadow-xs">
      <MapContainer center={center} zoom={14} scrollWheelZoom style={{ height: "100%", width: "100%" }}>
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {!picker && !campus && <FitBounds points={points} />}
        {campus && (
          <>
            <FlyToCampus campus={campus} radius={campus.radius} />
            {campus.radius && (
              <Circle
                center={[campus.lat, campus.lng]}
                radius={campus.radius}
                pathOptions={{ color: "#2563eb", weight: 2, fillColor: "#3b82f6", fillOpacity: 0.12 }}
              />
            )}
            <Marker position={[campus.lat, campus.lng]} icon={campusIcon} zIndexOffset={1000}>
              <Tooltip direction="top" offset={[0, -14]} permanent>
                {campus.name}
              </Tooltip>
            </Marker>
          </>
        )}
        {points.length > 0 && (
          <PriceClusterLayer
            points={points}
            selectedId={selected?.id ?? null}
            onSelect={linkToListing ? setSelectedId : null}
          />
        )}
        {linkToListing && <ClearOnMapClick onClear={() => setSelectedId(null)} />}
        {picker && <ClickToPick onPick={picker.onPick} />}
        {picker?.value && <Marker position={[picker.value.lat, picker.value.lng]} icon={pinIcon} />}
      </MapContainer>
      {selected && <PreviewCard point={selected} onClose={() => setSelectedId(null)} />}
    </div>
  );
}

type MapProps = Parameters<typeof LeafletMap>[0];

const pointsKey = (ps: MapPoint[] = []) =>
  ps.map((p) => `${p.id}:${p.lat}:${p.lng}:${p.label}:${p.verified ? 1 : 0}:${p.deal ?? ""}:${p.months ?? ""}:${p.preview?.title ?? ""}`).join("|");
const campusKey = (c?: CampusFocus | null) => (c ? `${c.name}:${c.lat}:${c.lng}:${c.radius}` : "");

/**
 * 서버 화면이 새로 그려질 때(필터 변경, router.refresh 등) points 배열은 매번 새로 만들어진다.
 * 내용이 같으면 지도를 다시 그리지 않도록 값 기준으로 비교한다.
 */
export default memo(
  LeafletMap,
  (a: MapProps, b: MapProps) =>
    a.height === b.height &&
    a.linkToListing === b.linkToListing &&
    a.picker?.value?.lat === b.picker?.value?.lat &&
    a.picker?.value?.lng === b.picker?.value?.lng &&
    a.picker?.onPick === b.picker?.onPick &&
    !!a.picker === !!b.picker &&
    campusKey(a.campus) === campusKey(b.campus) &&
    pointsKey(a.points) === pointsKey(b.points),
);
