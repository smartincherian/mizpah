import "server-only";

/**
 * Turn a Google Maps share link into church details.
 *
 * Accepts short links (maps.app.goo.gl/…, goo.gl/maps/…) and full ones
 * (google.com/maps/place/…, maps.google.com/?q=lat,lng). The name and pin come
 * from the link itself; the address from OpenStreetMap; phone and website from
 * Google Places when GOOGLE_PLACES_API_KEY is set.
 */

export type PlaceFromLink = {
  name: string;
  lat: number;
  lng: number;
  address: string;
  city: string;
  phone: string;
  website: string;
};

const UA = "Mizpah church directory";

/** Only ever fetch Google Maps hosts, so the link can't point us anywhere else. */
function isMapsUrl(u: URL) {
  if (u.protocol !== "https:" && u.protocol !== "http:") return false;
  const h = u.hostname.toLowerCase();
  if (h === "maps.app.goo.gl") return true;
  if (h === "goo.gl") return u.pathname.startsWith("/maps");
  if (/^maps\.google\.[a-z.]+$/.test(h)) return true;
  if (/^(www\.)?google\.[a-z.]+$/.test(h)) return u.pathname.startsWith("/maps") || u.searchParams.has("q");
  return false;
}

/** Pull the first URL out of whatever was pasted (Google's share text adds words around it). */
export function extractUrl(text: string): URL | null {
  const m = text.match(/https?:\/\/\S+/);
  if (!m) return null;
  try {
    return new URL(m[0]);
  } catch {
    return null;
  }
}

/** Follow short-link redirects, checking every hop is still Google Maps. */
async function expand(url: URL): Promise<URL> {
  let current = url;
  for (let hop = 0; hop < 5; hop++) {
    if (!isMapsUrl(current)) throw new Error("That isn't a Google Maps link.");
    const short = current.hostname.endsWith("goo.gl");
    if (!short) return current;
    const res = await fetch(current, { redirect: "manual", headers: { "User-Agent": UA } }).catch(() => {
      throw new Error("Couldn't open that Google Maps link. Try again in a moment.");
    });
    const loc = res.headers.get("location");
    if (!loc) throw new Error("That Google Maps link didn't open. Copy it again from Share.");
    current = new URL(loc, current);
  }
  throw new Error("That Google Maps link redirects too many times.");
}

const num = (s: string | undefined) => (s === undefined ? NaN : Number(s));
const valid = (lat: number, lng: number) => Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;

/** Name and coordinates from a full Google Maps URL. */
export function parseMapsUrl(u: URL): { name: string; lat: number; lng: number } | null {
  const path = decodeURIComponent(u.pathname.replace(/\+/g, " "));
  const name = path.match(/\/maps\/place\/([^/]+)/)?.[1]?.trim() ?? "";

  // !3d<lat>!4d<lng> is the place itself; @lat,lng is only the camera.
  const pins = [...u.href.matchAll(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/g)];
  const pin = pins[pins.length - 1];
  const at = u.pathname.match(/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/);
  const q = (u.searchParams.get("q") ?? u.searchParams.get("query") ?? u.searchParams.get("ll") ?? "").match(
    /^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/,
  );

  for (const m of [pin, q, at]) {
    if (m && valid(num(m[1]), num(m[2]))) {
      const coordsOnly = /^-?\d+(\.\d+)?,\s*-?\d+(\.\d+)?$/.test(name);
      return { name: coordsOnly ? "" : name, lat: num(m[1]), lng: num(m[2]) };
    }
  }
  return null;
}

async function reverseGeocode(lat: number, lng: number) {
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&accept-language=en&lat=${lat}&lon=${lng}`,
      { headers: { "User-Agent": UA, Accept: "application/json" } },
    );
    if (!res.ok) return { address: "", city: "" };
    const d = (await res.json()) as { display_name?: string; address?: Record<string, string> };
    const a = d.address ?? {};
    return {
      address: d.display_name ?? "",
      city: a.city || a.town || a.village || a.suburb || a.county || "",
    };
  } catch {
    return { address: "", city: "" };
  }
}

async function placesDetails(name: string, lat: number, lng: number) {
  const key = process.env.GOOGLE_PLACES_API_KEY;
  if (!key || !name) return null;
  try {
    const res = await fetch("https://places.googleapis.com/v1/places:searchText", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": key,
        "X-Goog-FieldMask": "places.formattedAddress,places.internationalPhoneNumber,places.websiteUri",
      },
      body: JSON.stringify({
        textQuery: name,
        maxResultCount: 1,
        locationBias: { circle: { center: { latitude: lat, longitude: lng }, radius: 150 } },
      }),
    });
    if (!res.ok) return null;
    const p = ((await res.json()) as { places?: { formattedAddress?: string; internationalPhoneNumber?: string; websiteUri?: string }[] })
      .places?.[0];
    return p ? { address: p.formattedAddress ?? "", phone: p.internationalPhoneNumber ?? "", website: p.websiteUri ?? "" } : null;
  } catch {
    return null;
  }
}

export async function placeFromLink(text: string): Promise<PlaceFromLink> {
  const url = extractUrl(text);
  if (!url || !isMapsUrl(url)) throw new Error("Paste a Google Maps link, like https://maps.app.goo.gl/…");
  const full = await expand(url);
  const parsed = parseMapsUrl(full);
  if (!parsed) throw new Error("That link has no location in it. Open the church in Google Maps, tap Share and copy the link.");

  const [geo, places] = await Promise.all([reverseGeocode(parsed.lat, parsed.lng), placesDetails(parsed.name, parsed.lat, parsed.lng)]);
  return {
    name: parsed.name,
    lat: parsed.lat,
    lng: parsed.lng,
    address: places?.address || geo.address,
    city: geo.city,
    phone: places?.phone ?? "",
    website: places?.website ?? "",
  };
}
