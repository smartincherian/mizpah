import "server-only";
import crypto from "node:crypto";
import { tx } from "./db";
import { lockOpenInvite, markInviteUsed, noMembersYet } from "./members";

/** Thrown when a new Google account would be created without a valid open invite. */
export class InviteRequiredError extends Error {
  constructor() {
    super("An invite is required to join");
    this.name = "InviteRequiredError";
  }
}

/** Google sign-in (OpenID Connect, authorization code + PKCE). Enabled when both env vars are set. */
export const googleEnabled = () => Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);

export const FLOW_COOKIE = "mcb_google_flow";

export type Flow = { state: string; nonce: string; verifier: string; next: string; invite: string };

const b64url = (buf: Buffer) => buf.toString("base64url");
export const randomToken = () => b64url(crypto.randomBytes(32));
export const challengeFor = (verifier: string) => b64url(crypto.createHash("sha256").update(verifier).digest());

export function authorizeUrl(redirectUri: string, flow: Flow): string {
  const u = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  u.search = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID!,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "openid email profile",
    state: flow.state,
    nonce: flow.nonce,
    code_challenge: challengeFor(flow.verifier),
    code_challenge_method: "S256",
    prompt: "select_account",
  }).toString();
  return u.toString();
}

export type GoogleProfile = { sub: string; email: string; name: string };

/**
 * Exchanges the code for tokens. The ID token comes straight from Google's token
 * endpoint over TLS (authenticated with our client secret), so its claims are trusted
 * without a signature check, per Google's OpenID Connect guide. We still check
 * issuer, audience, expiry, nonce and that the email is verified.
 */
export async function exchangeCode(code: string, redirectUri: string, flow: Flow): Promise<GoogleProfile> {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: process.env.GOOGLE_CLIENT_ID!,
      client_secret: process.env.GOOGLE_CLIENT_SECRET!,
      redirect_uri: redirectUri,
      grant_type: "authorization_code",
      code_verifier: flow.verifier,
    }),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Google token exchange failed (${res.status})`);
  const { id_token } = (await res.json()) as { id_token?: string };
  const part = id_token?.split(".")[1];
  if (!part) throw new Error("Google returned no ID token");
  const c = JSON.parse(Buffer.from(part, "base64url").toString("utf8")) as Record<string, unknown>;

  if (c.iss !== "https://accounts.google.com" && c.iss !== "accounts.google.com") throw new Error("Bad issuer");
  if (c.aud !== process.env.GOOGLE_CLIENT_ID) throw new Error("Bad audience");
  if (typeof c.exp !== "number" || c.exp * 1000 < Date.now()) throw new Error("ID token expired");
  if (c.nonce !== flow.nonce) throw new Error("Bad nonce");
  if (c.email_verified !== true || typeof c.email !== "string" || typeof c.sub !== "string")
    throw new Error("Google account has no verified email");

  const email = c.email.toLowerCase();
  const name = (typeof c.name === "string" && c.name.trim()) || email.split("@")[0];
  return { sub: c.sub, email, name: name.slice(0, 80) };
}

function baseUsername(email: string): string {
  let base = email.split("@")[0].toLowerCase().replace(/[^a-z0-9_]/g, "_").replace(/_+/g, "_").slice(0, 24);
  if (base.length < 3) base = `${base}_user`.slice(0, 24);
  return base;
}

/** Finds the user for this Google account, linking or creating one as needed. Returns the user id. */
export async function upsertGoogleUser(p: GoogleProfile, invite: string): Promise<number> {
  return tx(async (t) => {
    const bySub = await t.one<{ id: number }>("SELECT id FROM users WHERE google_sub = $1", [p.sub]);
    if (bySub) return bySub.id;

    const byEmail = await t.one<{ id: number }>("SELECT id FROM users WHERE email = $1 FOR NO KEY UPDATE", [p.email]);
    if (byEmail) {
      // Emails were never verified at sign-up, so Google's verification is the first proof of
      // ownership. Clear the old password and sessions so nobody who pre-registered this
      // address can keep access.
      await t.run("UPDATE users SET google_sub = $1, password_hash = '' WHERE id = $2", [p.sub, byEmail.id]);
      await t.run("DELETE FROM sessions WHERE user_id = $1", [byEmail.id]);
      return byEmail.id;
    }

    // Creating a new account: serialise with other sign-ups, then require the first-account
    // case or a valid open invite.
    await t.run("LOCK TABLE users IN SHARE ROW EXCLUSIVE MODE");
    const first = await noMembersYet(t);
    const inv = first ? undefined : await lockOpenInvite(t, invite);
    if (!first && !inv) throw new InviteRequiredError();

    const base = baseUsername(p.email);
    for (let i = 0; i < 20; i++) {
      const username = i === 0 ? base : `${base}_${crypto.randomInt(100, 10000)}`;
      const taken = await t.one("SELECT 1 FROM users WHERE username = $1", [username]);
      if (taken) continue;
      const row = await t.one<{ id: number }>(
        `INSERT INTO users (username, email, name, password_hash, google_sub, role, is_admin, invited_by)
         VALUES ($1, $2, $3, '', $4, $5, $6, $7) RETURNING id`,
        [username, p.email, p.name, p.sub, first ? "superadmin" : "user", first, inv?.created_by ?? null],
      );
      if (inv) await markInviteUsed(t, inv.id, row!.id);
      return row!.id;
    }
    throw new Error("Could not pick a username");
  });
}
