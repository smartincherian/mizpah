"use client";

const DENIED = "Location permission was denied. You can search for a place instead.";
const UNAVAILABLE = "Couldn't find your location. Check that Location is turned on in your phone's settings, or search for a place instead.";
const TIMEOUT = "Finding your location is taking too long. Try again, or search for a place instead.";

function ask(options: PositionOptions): Promise<[number, number]> {
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve([pos.coords.latitude, pos.coords.longitude]),
      (err) => reject(new Error(err.code === err.PERMISSION_DENIED ? DENIED : err.code === err.TIMEOUT ? TIMEOUT : UNAVAILABLE)),
      options,
    );
  });
}

/**
 * The visitor's position. By default it asks for the quick, approximate fix phones get
 * from Wi-Fi and cell towers (plenty for "churches near me"), and only falls back to GPS
 * if that fails. `precise` (for pinning a church) goes straight to GPS and waits longer,
 * because GPS often needs more than 10 seconds indoors or on a first fix.
 */
export async function getBrowserLocation({ precise = false }: { precise?: boolean } = {}): Promise<[number, number]> {
  if (!("geolocation" in navigator)) throw new Error("Your browser does not support location.");
  const gps: PositionOptions = { enableHighAccuracy: true, timeout: 20000, maximumAge: 60000 };
  if (precise) return ask(gps);
  try {
    return await ask({ enableHighAccuracy: false, timeout: 8000, maximumAge: 300000 });
  } catch (e) {
    if ((e as Error).message === DENIED) throw e;
    return ask(gps);
  }
}

export type GeoHit = { lat: number; lng: number; label: string };

/** Place search using OpenStreetMap Nominatim (free; light use only). */
export async function searchPlace(q: string): Promise<GeoHit[]> {
  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&q=${encodeURIComponent(q)}`;
  const res = await fetch(url, { headers: { Accept: "application/json" } });
  if (!res.ok) throw new Error("Place search failed. Please try again.");
  const data = (await res.json()) as { lat: string; lon: string; display_name: string }[];
  return data.map((d) => ({ lat: Number(d.lat), lng: Number(d.lon), label: d.display_name }));
}
