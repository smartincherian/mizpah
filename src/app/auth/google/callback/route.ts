import { NextResponse, type NextRequest } from "next/server";
import { createSession } from "@/lib/auth";
import { FLOW_COOKIE, exchangeCode, upsertGoogleUser, type Flow } from "@/lib/google";

export async function GET(req: NextRequest) {
  const fail = () => {
    const res = NextResponse.redirect(new URL("/login?error=google", req.url));
    res.cookies.delete({ name: FLOW_COOKIE, path: "/auth/google" });
    return res;
  };

  let flow: Flow;
  try {
    flow = JSON.parse(req.cookies.get(FLOW_COOKIE)?.value ?? "");
  } catch {
    return fail();
  }
  const params = req.nextUrl.searchParams;
  const code = params.get("code");
  if (!code || !flow.state || params.get("state") !== flow.state) return fail();

  try {
    const redirectUri = new URL("/auth/google/callback", req.nextUrl.origin).toString();
    const profile = await exchangeCode(code, redirectUri, flow);
    const userId = await upsertGoogleUser(profile);
    await createSession(userId);
  } catch (e) {
    console.error("Google sign-in failed:", e);
    return fail();
  }

  const res = NextResponse.redirect(new URL(flow.next, req.url));
  res.cookies.delete({ name: FLOW_COOKIE, path: "/auth/google" });
  return res;
}
