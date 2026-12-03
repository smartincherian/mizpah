import "server-only";
import { db, type Db } from "./db";
import { inviteStatus } from "./invites";
import type { Role } from "./roles";

export const INVITE_ONLY_MESSAGE = "Mizpah is invite-only for now. Ask a Catholic friend for an invite.";

/** True when no account exists yet (the first account becomes the superadmin). */
export async function noMembersYet(t: Db = db): Promise<boolean> {
  const r = await t.one<{ empty: boolean }>("SELECT NOT EXISTS (SELECT 1 FROM users) AS empty");
  return r!.empty;
}

/**
 * Inside a transaction: locks the invite row and returns it only if it is still open.
 * Concurrent claims of the same invite serialise on the row lock; the loser sees it as used.
 */
export async function lockOpenInvite(t: Db, token: string): Promise<{ id: number; created_by: number } | undefined> {
  if (!token) return undefined;
  const row = await t.one<{
    id: number; created_by: number; expires_at: string; used_at: string | null; revoked_at: string | null;
  }>("SELECT id, created_by, expires_at, used_at, revoked_at FROM invites WHERE token = $1 FOR UPDATE", [token]);
  if (!row || inviteStatus(row) !== "open") return undefined;
  return { id: row.id, created_by: row.created_by };
}

export async function markInviteUsed(t: Db, inviteId: number, userId: number): Promise<void> {
  await t.run("UPDATE invites SET used_by = $1, used_at = now() WHERE id = $2", [userId, inviteId]);
}

export type Invite = {
  id: number;
  token: string;
  label: string;
  created_at: string;
  expires_at: string;
  used_at: string | null;
  revoked_at: string | null;
  used_by_name: string | null;
};

export async function getMyInvites(userId: number): Promise<Invite[]> {
  return db.all<Invite>(
    `SELECT i.id, i.token, i.label, i.created_at, i.expires_at, i.used_at, i.revoked_at, u.name AS used_by_name
     FROM invites i LEFT JOIN users u ON u.id = i.used_by
     WHERE i.created_by = $1 ORDER BY i.created_at DESC, i.id DESC`,
    [userId],
  );
}

export async function countOpenInvites(userId: number): Promise<number> {
  const r = await db.one<{ n: number }>(
    "SELECT COUNT(*)::int AS n FROM invites WHERE created_by = $1 AND used_at IS NULL AND revoked_at IS NULL AND expires_at > now()",
    [userId],
  );
  return r?.n ?? 0;
}

export async function getInviteByToken(token: string): Promise<(Invite & { inviter_name: string }) | undefined> {
  return db.one<Invite & { inviter_name: string }>(
    `SELECT i.id, i.token, i.label, i.created_at, i.expires_at, i.used_at, i.revoked_at,
            u.name AS used_by_name, c.name AS inviter_name
     FROM invites i JOIN users c ON c.id = i.created_by LEFT JOIN users u ON u.id = i.used_by
     WHERE i.token = $1`,
    [token],
  );
}

export type MemberRow = {
  id: number;
  username: string;
  name: string;
  role: Role;
  suspended_at: string | null;
  invite_limit: number | null;
  invited_by_username: string | null;
  created_at: string;
};

/** Members for the admin list, newest first. Never selects email. */
export async function listMembers(q: string): Promise<MemberRow[]> {
  const term = q.trim().slice(0, 100).replace(/[\\%_]/g, "\\$&");
  return db.all<MemberRow>(
    `SELECT u.id, u.username, u.name, u.role, u.suspended_at, u.invite_limit, u.created_at,
            i.username AS invited_by_username
     FROM users u LEFT JOIN users i ON i.id = u.invited_by
     WHERE $1 = '' OR u.name ILIKE '%' || $1 || '%' OR u.username ILIKE '%' || $1 || '%'
     ORDER BY u.created_at DESC, u.id DESC
     LIMIT 200`,
    [term],
  );
}

/** Active (not suspended) superadmins: the ones who can still sign in. */
export async function countSuperadmins(t: Db = db): Promise<number> {
  const r = await t.one<{ n: number }>(
    "SELECT COUNT(*)::int AS n FROM users WHERE role = 'superadmin' AND suspended_at IS NULL",
  );
  return r?.n ?? 0;
}
