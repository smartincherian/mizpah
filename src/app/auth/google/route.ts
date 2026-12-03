import { NextResponse, type NextRequest } from "next/server";
import { FLOW_COOKIE, authorizeUrl, googleEnabled, randomToken, type Flow } from "@/lib/google";

export async function GET(req: NextRequest) {
  if (!googleEnabled()) return NextResponse.redirect(new URL("/login?error=google_off", req.url));
  const next = req.nextUrl.searchParams.get("next") ?? "/";
  const invite = req.nextUrl.searchParams.get("invite") ?? "";
  const flow: Flow = {
    invite: invite.slice(0, 200),
    state: randomToken(),
    nonce: randomToken(),
    verifier: randomToken(),
    next: next.startsWith("/") && !next.startsWith("//") ? next : "/",
  };
  const redirectUri = new URL("/auth/google/callback", req.nextUrl.origin).toString();
  const res = NextResponse.redirect(authorizeUrl(redirectUri, flow));
  res.cookies.set(FLOW_COOKIE, JSON.stringify(flow), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/auth/google",
    maxAge: 600,
  });
  return res;
}
