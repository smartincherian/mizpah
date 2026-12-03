import "server-only";
import { db } from "./db";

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
