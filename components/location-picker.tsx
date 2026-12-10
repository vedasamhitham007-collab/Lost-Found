"use client";

import React, { useEffect, useRef } from "react";
import "leaflet/dist/leaflet.css";
import { MapPin } from "lucide-react";
import { CAMPUS_ZONES } from "@/lib/constants";
import { cn } from "@/lib/utils";

interface LocationPickerProps {
  zone: string;
  lat: number | null;
  lng: number | null;
  locationName: string;
  onChange: (next: {
    zone: string;
    lat: number;
    lng: number;
    locationName?: string;
  }) => void;
}

export function LocationPicker({
  zone,
  lat,
  lng,
  locationName,
  onChange,
}: LocationPickerProps) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<import("leaflet").Map | null>(null);
  const markerRef = useRef<import("leaflet").Marker | null>(null);

  const selectedZone =
    CAMPUS_ZONES.find((z) => z.id === zone) ?? CAMPUS_ZONES[0]!;
  const activeLat = lat ?? selectedZone.lat;
  const activeLng = lng ?? selectedZone.lng;

  useEffect(() => {
    let mounted = true;
    const container = mapContainerRef.current;
    if (!container) return;

    async function initMap() {
      const L = await import("leaflet");
      if (!mounted || !container || mapRef.current) return;

      const map = L.map(container, {
        center: [activeLat, activeLng],
        zoom: 16,
      });

      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "&copy; OpenStreetMap contributors",
      }).addTo(map);

      const pinIcon = L.divIcon({
        className: "refind-map-pin",
        html: `<div style="width:20px;height:20px;border-radius:9999px;background:#0d9488;border:3px solid white;box-shadow:0 2px 8px rgba(0,0,0,0.35);"></div>`,
        iconSize: [20, 20],
        iconAnchor: [10, 10],
      });

      const marker = L.marker([activeLat, activeLng], {
        icon: pinIcon,
        draggable: true,
      }).addTo(map);

      marker.on("dragend", () => {
        const pos = marker.getLatLng();
        onChange({ zone, lat: Number(pos.lat.toFixed(6)), lng: Number(pos.lng.toFixed(6)) });
      });

      map.on("click", (ev) => {
        const pos = ev.latlng;
        marker.setLatLng(pos);
        onChange({ zone, lat: Number(pos.lat.toFixed(6)), lng: Number(pos.lng.toFixed(6)) });
      });

      mapRef.current = map;
      markerRef.current = marker;
    }

    void initMap();

    return () => {
      mounted = false;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        markerRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (mapRef.current && markerRef.current && lat !== null && lng !== null) {
      markerRef.current.setLatLng([lat, lng]);
      mapRef.current.panTo([lat, lng], { animate: true });
    }
  }, [lat, lng]);

  return (
    <div className="space-y-3">
      <div>
        <label className="mb-1.5 block text-xs font-medium text-[var(--foreground)]">
          Campus Zone
        </label>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {CAMPUS_ZONES.map((z) => {
            const active = z.id === zone;
            return (
              <button
                key={z.id}
                type="button"
                onClick={() =>
                  onChange({
                    zone: z.id,
                    lat: z.lat,
                    lng: z.lng,
                    locationName: locationName || z.name,
                  })
                }
                className={cn(
                  "flex items-start gap-2 rounded-xl border p-2.5 text-left text-xs transition-colors cursor-pointer",
                  active
                    ? "border-teal-500 bg-teal-500/10 text-[var(--foreground)]"
                    : "border-[var(--border)] bg-[var(--card)] text-[var(--muted-foreground)] hover:border-teal-500/40"
                )}
              >
                <MapPin
                  className={cn(
                    "mt-0.5 h-3.5 w-3.5 shrink-0",
                    active ? "text-teal-500" : "text-[var(--muted-foreground)]"
                  )}
                />
                <div>
                  <div className="font-semibold text-[var(--foreground)]">
                    {z.shortName}
                  </div>
                  <div className="line-clamp-1 text-[11px] opacity-80">
                    {z.description}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <div className="mb-1.5 flex items-center justify-between text-xs">
          <span className="font-medium">Drop or drag pin on map</span>
          <span className="font-mono text-[11px] text-[var(--muted-foreground)]">
            {activeLat.toFixed(4)}, {activeLng.toFixed(4)}
          </span>
        </div>
        <div
          ref={mapContainerRef}
          className="h-60 w-full overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--muted)]"
        />
      </div>
    </div>
  );
}

