import "server-only";
import { headers } from "next/headers";

/** The origin this request came in on (e.g. https://mycatholicbuddy.vercel.app), for absolute share links. */
export async function siteOrigin(): Promise<string> {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}
