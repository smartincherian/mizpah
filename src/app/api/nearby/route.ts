import { NextResponse, type NextRequest } from "next/server";
import { findNearby, soonestLater } from "@/lib/data";
import { KINDS, isRite, type Kind } from "@/lib/constants";

export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams;
  const lat = Number(p.get("lat"));
  const lng = Number(p.get("lng"));
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    return NextResponse.json({ error: "lat and lng are required" }, { status: 400 });
  }
  const radiusKm = Math.min(Math.max(Number(p.get("radius")) || 10, 1), 100);
  const kindParam = p.get("kind");
  const kind = kindParam && (KINDS as readonly string[]).includes(kindParam) ? (kindParam as Kind) : undefined;
  const dayParam = p.get("day");
  const dayNum = dayParam === null || dayParam === "" ? NaN : Number(dayParam);
  const day =
    dayParam === "today" ? "today" : Number.isInteger(dayNum) && dayNum >= 0 && dayNum <= 6 ? dayNum : undefined;
  const riteParam = p.get("rite") ?? "";
  const rite = isRite(riteParam) ? riteParam : undefined;

  const all = await findNearby({ lat, lng, radiusKm, kind, day, rite });
  // The list shows only churches with something on the chosen day; `later` covers
  // "today's are over, the next one is tomorrow at …".
  const results = all.filter((r) => r.schedules.length > 0);
  const later = day === "today" ? soonestLater(all) : undefined;
  return NextResponse.json({ results, later: later ?? null });
}
