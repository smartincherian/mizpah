import "server-only";
import { Pool, types, type PoolClient } from "pg";
import { attachDatabasePool } from "@vercel/functions";

// COUNT/SUM return bigint: parse to number. Timestamps: ISO strings (plain data for Client Components).
types.setTypeParser(20, (v) => Number(v));
types.setTypeParser(1184, (v) => new Date(v).toISOString());

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  username TEXT NOT NULL UNIQUE,
  email TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  bio TEXT NOT NULL DEFAULT '',
  parish TEXT NOT NULL DEFAULT '',
  password_hash TEXT NOT NULL,
  is_admin BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE users ADD COLUMN IF NOT EXISTS google_sub TEXT UNIQUE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS role TEXT NOT NULL DEFAULT 'user'
  CHECK (role IN ('superadmin','admin','user'));
ALTER TABLE users ADD COLUMN IF NOT EXISTS suspended_at TIMESTAMPTZ;
ALTER TABLE users ADD COLUMN IF NOT EXISTS invite_limit INTEGER;
ALTER TABLE users ADD COLUMN IF NOT EXISTS invited_by INTEGER REFERENCES users(id) ON DELETE SET NULL;
-- Pre-roles admins become superadmins. Safe to re-run: every role change keeps is_admin = (role <> 'user').
-- Any manual role change must also set is_admin = (role <> 'user'), or this line re-promotes to superadmin.
UPDATE users SET role = 'superadmin' WHERE is_admin AND role = 'user';
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);

CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE IF NOT EXISTS invites (
  id SERIAL PRIMARY KEY,
  token TEXT NOT NULL UNIQUE,
  created_by INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  label TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL,
  used_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  used_at TIMESTAMPTZ,
  revoked_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_invites_created_by ON invites(created_by);

CREATE TABLE IF NOT EXISTS churches (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  address TEXT NOT NULL,
  city TEXT NOT NULL DEFAULT '',
  lat DOUBLE PRECISION NOT NULL,
  lng DOUBLE PRECISION NOT NULL,
  phone TEXT NOT NULL DEFAULT '',
  website TEXT NOT NULL DEFAULT '',
  timezone TEXT NOT NULL DEFAULT 'UTC',
  rite TEXT NOT NULL DEFAULT 'latin',
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_churches_latlng ON churches(lat, lng);
ALTER TABLE churches ADD COLUMN IF NOT EXISTS diocese TEXT NOT NULL DEFAULT '';
CREATE INDEX IF NOT EXISTS idx_churches_diocese ON churches(lower(diocese));
-- Bulk-imported churches (scripts/import-churches) record where they came from and stay
-- unverified until a correction to them is approved. Churches people add are verified.
ALTER TABLE churches ADD COLUMN IF NOT EXISTS source TEXT NOT NULL DEFAULT '';
ALTER TABLE churches ADD COLUMN IF NOT EXISTS source_id TEXT NOT NULL DEFAULT '';
ALTER TABLE churches ADD COLUMN IF NOT EXISTS source_url TEXT NOT NULL DEFAULT '';
ALTER TABLE churches ADD COLUMN IF NOT EXISTS verified BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE churches ADD COLUMN IF NOT EXISTS location_quality TEXT NOT NULL DEFAULT 'exact'
  CHECK (location_quality IN ('exact','approximate'));
CREATE UNIQUE INDEX IF NOT EXISTS idx_churches_source ON churches(source, source_id) WHERE source <> '';

CREATE TABLE IF NOT EXISTS schedules (
  id SERIAL PRIMARY KEY,
  church_id INTEGER NOT NULL REFERENCES churches(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('mass','confession','adoration')),
  day_of_week SMALLINT NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
  start_time TEXT NOT NULL,
  end_time TEXT NOT NULL DEFAULT '',
  language TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  rite TEXT NOT NULL DEFAULT '',
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_schedules_church ON schedules(church_id);

CREATE TABLE IF NOT EXISTS corrections (
  id SERIAL PRIMARY KEY,
  target_type TEXT NOT NULL CHECK (target_type IN ('church','schedule')),
  target_id INTEGER NOT NULL,
  action TEXT NOT NULL CHECK (action IN ('update','delete')),
  proposed TEXT NOT NULL DEFAULT '{}',
  reason TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  submitted_by INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reviewed_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  review_note TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  reviewed_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_corrections_status ON corrections(status);

CREATE TABLE IF NOT EXISTS contributions (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('church_added','schedule_added','correction_approved')),
  church_id INTEGER REFERENCES churches(id) ON DELETE SET NULL,
  description TEXT NOT NULL,
  points INTEGER NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_contributions_user ON contributions(user_id);

-- Community: posts on the members-only wall. hidden_at is set by moderation (reports, later).
CREATE TABLE IF NOT EXISTS posts (
  id SERIAL PRIMARY KEY,
  author_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  language TEXT NOT NULL DEFAULT 'en' CHECK (language IN ('en','ml')),
  tag TEXT CHECK (tag IN ('met_jesus','answered_prayer','reflection','bible_verse')),
  verse_text TEXT NOT NULL DEFAULT '',
  verse_ref TEXT NOT NULL DEFAULT '',
  anonymous BOOLEAN NOT NULL DEFAULT FALSE,
  hidden_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_posts_author ON posts(author_id, id DESC);

-- One-way buddies: user_id added buddy_id. No approval, no notification.
CREATE TABLE IF NOT EXISTS buddies (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  buddy_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, buddy_id),
  CHECK (user_id <> buddy_id)
);
CREATE INDEX IF NOT EXISTS idx_buddies_buddy ON buddies(buddy_id);

-- "I prayed a Hail Mary" on a post: once per member per post. Only the author sees the total.
CREATE TABLE IF NOT EXISTS hail_marys (
  post_id INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (post_id, user_id)
);
`;

type Globals = { __mcbPool?: Pool; __mcbSchema?: Promise<void> };
const g = globalThis as unknown as Globals;

function pool(): Pool {
  if (!g.__mcbPool) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) throw new Error("DATABASE_URL is not set. Run `vercel env pull` or set it in .env.local.");
    g.__mcbPool = new Pool({ connectionString, max: 5 });
    // Closes idle connections before a Vercel Function instance suspends.
    attachDatabasePool(g.__mcbPool);
  }
  return g.__mcbPool;
}

/** Creates tables on first use (idempotent). */
function ready(): Promise<void> {
  if (!g.__mcbSchema) {
    g.__mcbSchema = pool()
      .query(SCHEMA)
      .then(() => undefined)
      .catch((e) => {
        g.__mcbSchema = undefined;
        throw e;
      });
  }
  return g.__mcbSchema;
}

type Runner = Pick<PoolClient, "query">;

export type Db = {
  all<T>(sql: string, params?: unknown[]): Promise<T[]>;
  one<T>(sql: string, params?: unknown[]): Promise<T | undefined>;
  run(sql: string, params?: unknown[]): Promise<void>;
};

function wrap(r: () => Promise<Runner>): Db {
  return {
    async all<T>(sql: string, params: unknown[] = []) {
      return (await (await r()).query(sql, params)).rows as T[];
    },
    async one<T>(sql: string, params: unknown[] = []) {
      return (await (await r()).query(sql, params)).rows[0] as T | undefined;
    },
    async run(sql: string, params: unknown[] = []) {
      await (await r()).query(sql, params);
    },
  };
}

/** Query helpers. Use $1, $2… placeholders. */
export const db: Db = wrap(async () => {
  await ready();
  return pool();
});

/** Run fn inside a transaction on one connection; rolls back if it throws. */
export async function tx<T>(fn: (t: Db) => Promise<T>): Promise<T> {
  await ready();
  const client = await pool().connect();
  try {
    await client.query("BEGIN");
    const result = await fn(wrap(async () => client));
    await client.query("COMMIT");
    return result;
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
  }
}
