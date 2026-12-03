import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import crypto from "node:crypto";
import { cache } from "react";
import { db } from "./db";
import { isStaff, type Role } from "./roles";

const COOKIE = "mizpah_session";
const SESSION_DAYS = 30;

export type User = {
  id: number;
  username: string;
  email: string;
  name: string;
  bio: string;
  parish: string;
  role: Role;
  created_at: string;
};

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const candidate = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(hash, "hex");
  return expected.length === candidate.length && crypto.timingSafeEqual(candidate, expected);
}

export async function createSession(userId: number) {
  const token = crypto.randomBytes(32).toString("hex");
  const expires = new Date(Date.now() + SESSION_DAYS * 864e5);
  await db.run("INSERT INTO sessions (token, user_id, expires_at) VALUES ($1, $2, $3)", [token, userId, expires.toISOString()]);
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires,
  });
}

export async function destroySession() {
  const store = await cookies();
  const token = store.get(COOKIE)?.value;
  if (token) await db.run("DELETE FROM sessions WHERE token = $1", [token]);
  store.delete(COOKIE);
}

/** Cached per request: the layout and the page both ask for the user. */
export const getCurrentUser = cache(async (): Promise<User | null> => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const row = await db.one<User>(
    `SELECT u.id, u.username, u.email, u.name, u.bio, u.parish, u.role, u.created_at
     FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token = $1 AND s.expires_at > now() AND u.suspended_at IS NULL`,
    [token],
  );
  return row ?? null;
});

export async function requireUser(next = "/"): Promise<User> {
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);
  return user;
}

export async function requireAdmin(): Promise<User> {
  const user = await requireUser("/admin");
  if (!isStaff(user.role)) redirect("/");
  return user;
}

export async function requireSuperadmin(): Promise<User> {
  const user = await requireUser("/admin");
  if (user.role !== "superadmin") redirect("/admin");
  return user;
}
