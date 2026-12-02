"use client";

import { useEffect, useState } from "react";
import { getBrowserLocation } from "./geo";
import { formatDistance, haversineKm } from "@/lib/constants";

/**
 * "1.2 km from you". Shows straight away if the visitor already allowed location;
 * otherwise offers a button, so we never pop a permission prompt uninvited.
 */
export default function DistanceFromYou({ lat, lng, locale }: { lat: number; lng: number; locale: string }) {
  const [km, setKm] = useState<number | null>(null);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    let alive = true;
    navigator.permissions
      ?.query({ name: "geolocation" })
      .then((p) => (p.state === "granted" ? getBrowserLocation() : null))
      .then((pos) => {
        if (alive && pos) setKm(haversineKm(pos[0], pos[1], lat, lng));
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [lat, lng]);

  if (km !== null) return <p className="time font-semibold">{formatDistance(km, locale)} from you</p>;

  return (
    <p>
      <button
        type="button"
        className="link text-ink-soft hover:text-ink"
        onClick={async () => {
          setMsg("");
          try {
            const pos = await getBrowserLocation();
            setKm(haversineKm(pos[0], pos[1], lat, lng));
          } catch (e) {
            setMsg((e as Error).message);
          }
        }}
      >
        How far is it from me?
      </button>
      {msg ? <span className="hint ml-2">{msg}</span> : null}
    </p>
  );
}
