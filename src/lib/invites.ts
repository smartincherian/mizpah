import { randomBytes } from "node:crypto";
import type { Role } from "./roles.ts";

export const INVITE_DAYS = 30;

export type InviteSettings = { invite_limit_user: number; invite_limit_admin: number };

export const DEFAULT_INVITE_SETTINGS: InviteSettings = {
  invite_limit_user: 10,
  invite_limit_admin: 10,
};

export type InviteRow = {
  expires_at: string;
  used_at: string | null;
  revoked_at: string | null;
};

export type InviteStatus = "open" | "used" | "expired" | "revoked";

export function inviteStatus(row: InviteRow, now: Date = new Date()): InviteStatus {
  if (row.used_at) return "used";
  if (row.revoked_at) return "revoked";
  if (new Date(row.expires_at).getTime() <= now.getTime()) return "expired";
  return "open";
}

export function inviteAllowance(
  role: Role,
  override: number | null,
  settings: InviteSettings,
): number | null {
  if (role === "superadmin") return null;
  if (override !== null) return override;
  return role === "admin" ? settings.invite_limit_admin : settings.invite_limit_user;
}

export function canCreateInvite(openCount: number, allowance: number | null): boolean {
  return allowance === null || openCount < allowance;
}

export function newInviteToken(): string {
  return randomBytes(24).toString("base64url");
}

export function expiryFrom(created: Date): Date {
  return new Date(created.getTime() + INVITE_DAYS * 24 * 60 * 60 * 1000);
}
