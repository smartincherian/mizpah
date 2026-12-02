import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { churchesNear } from "@/lib/data";
import { placeFromLink } from "@/lib/mapsLink";

/** POST { text } with a Google Maps link → church details to prefill the add form. */
export async function POST(req: NextRequest) {
  if (!(await getCurrentUser())) {
    return NextResponse.json({ error: "Log in to add a church." }, { status: 401 });
  }
  const { text } = (await req.json().catch(() => ({}))) as { text?: unknown };
  if (typeof text !== "string" || !text.trim() || text.length > 2000) {
    return NextResponse.json({ error: "Paste a Google Maps link." }, { status: 400 });
  }
  try {
    const place = await placeFromLink(text);
    const existing = await churchesNear(place.lat, place.lng);
    return NextResponse.json({ place, existing });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 422 });
  }
}
