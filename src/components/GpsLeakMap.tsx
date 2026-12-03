"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { ExternalLink, MapPin } from "lucide-react";
import type { GpsCoordinates } from "@/core/metadata-scrubber";
import { TRANSLATIONS, type Locale } from "@/core/i18n";

interface GpsLeakMapProps {
  gps: GpsCoordinates;
  fileName: string;
  locale: Locale;
}

export default function GpsLeakMap({ gps, fileName, locale }: GpsLeakMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const t = TRANSLATIONS[locale].map;

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    if (mapRef.current) {
      mapRef.current.remove();
      mapRef.current = null;
    }

    const map = L.map(container, {
      center: [gps.latitude, gps.longitude],
      zoom: 15,
      scrollWheelZoom: false,
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 19,
    }).addTo(map);

    const markerIconEl = document.createElement("div");
    markerIconEl.style.cssText =
      "position:relative;width:26px;height:26px;display:flex;align-items:center;justify-content:center;";

    const outerRing = document.createElement("span");
    outerRing.style.cssText =
      "position:absolute;width:26px;height:26px;border-radius:9999px;background:rgba(220,38,38,0.22);border:1.5px solid rgba(220,38,38,0.75);";

    const innerDot = document.createElement("span");
    innerDot.style.cssText =
      "position:relative;width:11px;height:11px;border-radius:9999px;background:#dc2626;border:2px solid #ffffff;box-shadow:0 2px 6px rgba(15,23,42,0.35);";

    markerIconEl.appendChild(outerRing);
    markerIconEl.appendChild(innerDot);

    const pulseIcon = L.divIcon({
      className: "metawipe-gps-marker",
      html: markerIconEl,
      iconSize: [26, 26],
      iconAnchor: [13, 13],
    });

    L.circle([gps.latitude, gps.longitude], {
      radius: 90,
      color: "#dc2626",
      fillColor: "#ef4444",
      fillOpacity: 0.14,
      weight: 1.5,
    }).addTo(map);

    const popupEl = document.createElement("div");
    popupEl.style.cssText =
      "font-family:var(--font-jetbrains-mono),monospace;font-size:12px;line-height:1.45;";

    const titleEl = document.createElement("strong");
    titleEl.style.color = "#dc2626";
    titleEl.textContent = t.popupTitle;

    const fileLine = document.createElement("div");
    fileLine.textContent = `File: ${fileName}`;

    const coordLine = document.createElement("div");
    coordLine.textContent = `Lat: ${gps.latitude.toFixed(6)} | Lng: ${gps.longitude.toFixed(6)}`;

    popupEl.appendChild(titleEl);
    popupEl.appendChild(fileLine);
    popupEl.appendChild(coordLine);

    const marker = L.marker([gps.latitude, gps.longitude], {
      icon: pulseIcon,
    }).addTo(map);
    marker.bindPopup(popupEl);

    mapRef.current = map;

    const timer = window.setTimeout(() => {
      map.invalidateSize();
    }, 80);

    return () => {
      window.clearTimeout(timer);
      map.remove();
      mapRef.current = null;
    };
  }, [gps.latitude, gps.longitude, fileName, t.popupTitle]);

  const googleMapsUrl = `https://www.google.com/maps?q=${gps.latitude},${gps.longitude}`;

  return (
    <div className="space-y-3 w-full max-w-full overflow-hidden">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs">
        <div className="flex items-center gap-2 text-rose-900 min-w-0">
          <MapPin className="h-4 w-4 text-rose-600 shrink-0" />
          <span className="font-mono font-semibold truncate">
            {gps.latitude.toFixed(6)}, {gps.longitude.toFixed(6)}
            {typeof gps.altitude === "number"
              ? ` • ${gps.altitude.toFixed(1)}m`
              : ""}
          </span>
        </div>

        <a
          href={googleMapsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex w-full sm:w-auto items-center justify-center gap-1.5 rounded-full border border-rose-300 bg-white px-3 py-1.5 font-mono text-[11px] font-semibold text-rose-700 shadow-xs transition hover:bg-rose-100"
        >
          {t.openGoogleMaps}
          <ExternalLink className="h-3 w-3" />
        </a>
      </div>

      <div className="w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-100">
        <div ref={containerRef} className="h-60 sm:h-64 w-full z-0" />
      </div>

      <p className="text-[11px] text-slate-500 leading-relaxed">{t.privacyNote}</p>
    </div>
  );
}
