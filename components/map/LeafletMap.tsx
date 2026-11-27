"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from "react-leaflet";
import { useEffect } from "react";
import { useRouter } from "next/navigation";

export interface MapPoint {
  id: string;
  lat: number;
  lng: number;
  label: string;
  verified?: boolean;
}

// 기본 위치: 대전 서구 (목원대 인근)
export const DEFAULT_CENTER: [number, number] = [36.3275, 127.3387];

function priceIcon(label: string, verified?: boolean) {
  return L.divIcon({
    html: `<span class="price-marker${verified ? " verified" : ""}">${label}</span>`,
    className: "",
    iconSize: [0, 0],
  });
}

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

function ClickToPick({ onPick }: { onPick: (lat: number, lng: number) => void }) {
  useMapEvents({
    click(e) {
      onPick(e.latlng.lat, e.latlng.lng);
    },
  });
  return null;
}

export default function LeafletMap({
  points = [],
  height = 260,
  picker,
  linkToListing = true,
}: {
  points?: MapPoint[];
  height?: number;
  /** 지도를 클릭해 위치를 고르는 모드 (매물 등록) */
  picker?: { value: { lat: number; lng: number } | null; onPick: (lat: number, lng: number) => void };
  linkToListing?: boolean;
}) {
  const router = useRouter();
  const center: [number, number] = picker?.value
    ? [picker.value.lat, picker.value.lng]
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
        {!picker && <FitBounds points={points} />}
        {points.map((p) => (
          <Marker
            key={p.id}
            position={[p.lat, p.lng]}
            icon={priceIcon(p.label, p.verified)}
            eventHandlers={linkToListing ? { click: () => router.push(`/listings/${p.id}`) } : undefined}
          />
        ))}
        {picker && <ClickToPick onPick={picker.onPick} />}
        {picker?.value && <Marker position={[picker.value.lat, picker.value.lng]} icon={pinIcon} />}
      </MapContainer>
    </div>
  );
}
