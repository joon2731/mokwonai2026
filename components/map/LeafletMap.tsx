"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { Circle, MapContainer, Marker, TileLayer, Tooltip, useMap, useMapEvents } from "react-leaflet";
import { memo, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";

export interface MapPoint {
  id: string;
  lat: number;
  lng: number;
  label: string;
  verified?: boolean;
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

// 같은 가격표 아이콘은 한 번만 만들어 재사용 (렌더마다 새 아이콘 → 마커 DOM 교체를 막는다)
const iconCache = new Map<string, L.DivIcon>();
function priceIcon(label: string, verified?: boolean) {
  const key = `${verified ? 1 : 0}|${label}`;
  let icon = iconCache.get(key);
  if (!icon) {
    icon = L.divIcon({
      html: `<span class="price-marker${verified ? " verified" : ""}">${label}</span>`,
      className: "",
      iconSize: [0, 0],
    });
    iconCache.set(key, icon);
  }
  return icon;
}

/** 매물 마커 하나. 클릭 핸들러 객체를 고정해서 리렌더 때 이벤트를 다시 붙이지 않는다 */
const PriceMarker = memo(function PriceMarker({ point, link }: { point: MapPoint; link: boolean }) {
  const router = useRouter();
  const handlers = useMemo(
    () => (link ? { click: () => router.push(`/listings/${point.id}`) } : undefined),
    [link, router, point.id],
  );
  return <Marker position={[point.lat, point.lng]} icon={priceIcon(point.label, point.verified)} eventHandlers={handlers} />;
});

const pinIcon = L.divIcon({
  html: `<span class="price-marker">📍 여기</span>`,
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

const campusIcon = L.divIcon({
  html: `<span class="campus-marker">🎓</span>`,
  className: "",
  iconSize: [0, 0],
});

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
  linkToListing?: boolean;
  /** 학교 주변 필터: 학교 핀 + 반경 원 표시 */
  campus?: CampusFocus | null;
}) {
  const center: [number, number] = picker?.value
    ? [picker.value.lat, picker.value.lng]
    : campus
      ? [campus.lat, campus.lng]
      : points[0]
        ? [points[0].lat, points[0].lng]
        : DEFAULT_CENTER;

  return (
    <div style={{ height }} className="overflow-hidden rounded-2xl">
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
                pathOptions={{ color: "#1f63d6", weight: 2, fillColor: "#2f7cf6", fillOpacity: 0.12 }}
              />
            )}
            <Marker position={[campus.lat, campus.lng]} icon={campusIcon} zIndexOffset={1000}>
              <Tooltip direction="top" offset={[0, -14]} permanent>
                {campus.name}
              </Tooltip>
            </Marker>
          </>
        )}
        {points.map((p) => (
          <PriceMarker key={p.id} point={p} link={linkToListing} />
        ))}
        {picker && <ClickToPick onPick={picker.onPick} />}
        {picker?.value && <Marker position={[picker.value.lat, picker.value.lng]} icon={pinIcon} />}
      </MapContainer>
    </div>
  );
}

type MapProps = Parameters<typeof LeafletMap>[0];

const pointsKey = (ps: MapPoint[] = []) => ps.map((p) => `${p.id}:${p.lat}:${p.lng}:${p.label}:${p.verified ? 1 : 0}`).join("|");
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
