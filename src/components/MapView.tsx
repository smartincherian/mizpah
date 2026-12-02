"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { APIProvider, Map as GoogleMap, useMap, type MapMouseEvent } from "@vis.gl/react-google-maps";
import { ShareLinks } from "./ShareLinks";

export type MapPoint = {
  id: number;
  lat: number;
  lng: number;
  label: string;
  /** Church page. Points with an href open a details card when tapped. */
  href?: string;
  /** Short lines for the card, e.g. "1.2 km away", "Next Holy Mass 6:30 PM". */
  lines?: string[];
};

const API_KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ?? "";

// Hide Google's shops, hotels, landmarks and transit so churches are the only
// thing on the map you can tap. (Styles apply because the map has no Map ID.)
const MAP_STYLES: google.maps.MapTypeStyle[] = [
  { featureType: "poi", stylers: [{ visibility: "off" }] },
  { featureType: "poi.park", elementType: "geometry", stylers: [{ visibility: "on" }] },
  { featureType: "transit", stylers: [{ visibility: "off" }] },
];

/** Renders React content at a lat/lng, above the map tiles. */
function HtmlMarker({ lat, lng, zIndex, children }: { lat: number; lng: number; zIndex: number; children: ReactNode }) {
  const map = useMap();
  const [el, setEl] = useState<HTMLDivElement | null>(null);
  const pos = useRef({ lat, lng });
  const overlayRef = useRef<google.maps.OverlayView | null>(null);

  // One overlay per marker for the life of the map.
  useEffect(() => {
    if (!map) return;
    const div = document.createElement("div");
    div.style.position = "absolute";
    // Taps on a marker shouldn't also count as a tap on the map underneath.
    google.maps.OverlayView.preventMapHitsAndGesturesFrom(div);
    const overlay = new google.maps.OverlayView();
    overlay.onAdd = () => {
      overlay.getPanes()?.overlayMouseTarget.appendChild(div);
      setEl(div);
    };
    overlay.draw = () => {
      const p = overlay.getProjection()?.fromLatLngToDivPixel(new google.maps.LatLng(pos.current.lat, pos.current.lng));
      if (p) {
        div.style.left = `${p.x}px`;
        div.style.top = `${p.y}px`;
      }
    };
    overlay.onRemove = () => {
      div.remove();
      setEl(null);
    };
    overlay.setMap(map);
    overlayRef.current = overlay;
    return () => {
      overlay.setMap(null);
      overlayRef.current = null;
    };
  }, [map]);

  // Moving a marker just redraws it.
  useEffect(() => {
    pos.current = { lat, lng };
    overlayRef.current?.draw();
  }, [lat, lng]);

  // The outer div has no z-index, so this one stacks against the other markers.
  return el ? createPortal(<div style={{ position: "relative", zIndex }}>{children}</div>, el) : null;
}

/** A navy pin with a white cross: clearly a church, and clearly ours. */
function ChurchPin({ label, selected, onClick }: { label: string; selected: boolean; onClick?: () => void }) {
  const size = selected ? 1.25 : 1;
  const pin = (
    <svg width={34 * size} height={44 * size} viewBox="0 0 34 44" aria-hidden="true" className="drop-shadow-md">
      <path d="M17 43S2 28.4 2 17a15 15 0 0 1 30 0c0 11.4-15 26-15 26z" fill="#14213d" stroke="#fff" strokeWidth="2.5" />
      <path d="M15.3 8h3.4v4.6h5v3.2h-5V25h-3.4v-9.2h-5v-3.2h5z" fill="#fff" />
    </svg>
  );
  const place = "block -translate-x-1/2 -translate-y-full";
  return onClick ? (
    <button type="button" aria-label={label} title={label} onClick={onClick} className={`${place} cursor-pointer`}>
      {pin}
    </button>
  ) : (
    <span className={place} role="img" aria-label={label}>
      {pin}
    </span>
  );
}

function YouDot() {
  return (
    <span className="relative block h-4 w-4 -translate-x-1/2 -translate-y-1/2" role="img" aria-label="You are here">
      <span className="absolute -inset-2 rounded-full bg-[#1a73e8]/20" />
      <span className="absolute inset-0 rounded-full border-[3px] border-white bg-[#1a73e8] shadow-md" />
    </span>
  );
}

/** Moves the map when the centre or zoom props change, or fits it around `fitTo`. */
function Camera({ lat, lng, zoom, fitTo }: { lat: number; lng: number; zoom: number; fitTo?: string }) {
  const map = useMap();
  useEffect(() => {
    if (!map) return;
    const pts = fitTo ? (JSON.parse(fitTo) as [number, number][]) : [];
    if (pts.length > 1) {
      const b = new google.maps.LatLngBounds();
      for (const [a, o] of pts) b.extend({ lat: a, lng: o });
      map.fitBounds(b, 56);
      // Don't zoom in absurdly close when everything is a few metres apart.
      google.maps.event.addListenerOnce(map, "idle", () => {
        if ((map.getZoom() ?? 0) > 16) map.setZoom(16);
      });
    } else {
      map.setCenter({ lat, lng });
      map.setZoom(zoom);
    }
  }, [map, lat, lng, zoom, fitTo]);
  return null;
}

export default function MapView({
  center,
  zoom = 13,
  points = [],
  me,
  picked,
  onPick,
  fit = false,
  shareBase,
  className = "h-80",
}: {
  center: [number, number];
  zoom?: number;
  points?: MapPoint[];
  me?: [number, number] | null;
  picked?: [number, number] | null;
  onPick?: (lat: number, lng: number) => void;
  /** Zoom to show every point (and "me") instead of using center/zoom. */
  fit?: boolean;
  /** Site origin; when set, the details card offers WhatsApp/SMS sharing. */
  shareBase?: string;
  className?: string;
}) {
  const [openId, setOpenId] = useState<number | null>(null);
  const frame = `relative w-full overflow-hidden rounded-2xl ring-1 ring-line ${className}`;

  if (!API_KEY) {
    return <div className={`${frame} grid place-items-center bg-paper p-6 text-center text-ink-soft`}>The map isn&apos;t set up yet.</div>;
  }

  const open = points.find((p) => p.id === openId);
  // A string key keeps the camera effect's dependency stable across renders.
  const fitTo = fit ? JSON.stringify([...(me ? [me] : []), ...points.map((p) => [p.lat, p.lng])]) : undefined;

  const handleMapClick = (e: MapMouseEvent) => {
    const ll = e.detail.latLng;
    if (onPick && ll) onPick(ll.lat, ll.lng);
    setOpenId(null);
  };

  return (
    <APIProvider apiKey={API_KEY}>
      <div className={frame}>
        <GoogleMap
          defaultCenter={{ lat: center[0], lng: center[1] }}
          defaultZoom={zoom}
          styles={MAP_STYLES}
          gestureHandling="cooperative"
          streetViewControl={false}
          mapTypeControl={false}
          fullscreenControl={false}
          clickableIcons={false}
          onClick={handleMapClick}
          style={{ width: "100%", height: "100%" }}
        >
          <Camera lat={center[0]} lng={center[1]} zoom={zoom} fitTo={fitTo} />
          {me && (
            <HtmlMarker lat={me[0]} lng={me[1]} zIndex={1}>
              <YouDot />
            </HtmlMarker>
          )}
          {points.map((p) => (
            <HtmlMarker key={p.id} lat={p.lat} lng={p.lng} zIndex={p.id === openId ? 4 : 2}>
              <ChurchPin
                label={p.label}
                selected={p.id === openId}
                onClick={p.href ? () => setOpenId(p.id) : undefined}
              />
            </HtmlMarker>
          ))}
          {picked && (
            <HtmlMarker lat={picked[0]} lng={picked[1]} zIndex={3}>
              <ChurchPin label="Church location" selected />
            </HtmlMarker>
          )}
        </GoogleMap>

        {open?.href && (
          <div className="absolute inset-x-3 bottom-3 rounded-2xl bg-white p-4 shadow-[0_8px_30px_rgba(20,33,61,0.18)] ring-1 ring-line">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-display text-lg font-bold leading-snug">{open.label}</p>
                {open.lines?.map((l) => (
                  <p key={l} className="time text-[0.95rem] text-ink-soft">{l}</p>
                ))}
              </div>
              <button type="button" onClick={() => setOpenId(null)} aria-label="Close" className="-m-1 p-1 text-xl leading-none text-ink-soft hover:text-ink">
                ×
              </button>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <Link href={open.href} className="btn px-4 py-1.5 text-sm">See times</Link>
              <a
                href={`https://www.google.com/maps/dir/?api=1&destination=${open.lat},${open.lng}`}
                target="_blank"
                rel="noreferrer"
                className="btn-quiet px-3 py-1.5 text-sm"
              >
                Directions
              </a>
              {shareBase && <ShareLinks name={open.label} url={shareBase + open.href} compact />}
            </div>
          </div>
        )}
      </div>
    </APIProvider>
  );
}
