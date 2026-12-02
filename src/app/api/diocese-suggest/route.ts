import { NextResponse, type NextRequest } from "next/server";
import { isRite } from "@/lib/constants";
import { getDiocesesForRites, suggestDiocese } from "@/lib/data";
import { dioceseRites, knownDioceses } from "@/lib/dioceses";

/**
 * GET ?rite=…[&lat=…&lng=…] → the dioceses to offer for that rite, and (with a
 * pin) the one nearby same-rite churches mostly belong to.
 */
export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams;
  const rite = p.get("rite") ?? "";
  if (!isRite(rite)) return NextResponse.json({ error: "rite is required" }, { status: 400 });
  const rites = dioceseRites(rite);
  const lat = Number(p.get("lat"));
  const lng = Number(p.get("lng"));
  const hasPin = p.has("lat") && p.has("lng") && Number.isFinite(lat) && Number.isFinite(lng);

  const [used, suggestion] = await Promise.all([
    getDiocesesForRites(rites),
    hasPin ? suggestDiocese(lat, lng, rites) : undefined,
  ]);
  const seen = new Set<string>();
  const options = [...knownDioceses(rite), ...used.map((u) => u.name)].filter((n) => {
    const k = n.toLowerCase();
    return seen.has(k) ? false : (seen.add(k), true);
  });
  return NextResponse.json({ options, suggestion: suggestion ?? null });
}
