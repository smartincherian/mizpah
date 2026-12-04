import "server-only";
import { cache } from "react";
import { db } from "./db";
import { haversineKm, nextAfterToday, type Kind, type Rite } from "./constants";
import { nowIn } from "./tz";

export type Church = {
  id: number;
  name: string;
  address: string;
  city: string;
  lat: number;
  lng: number;
  phone: string;
  website: string;
  timezone: string;
  rite: Rite;
  diocese: string;
  created_by: number | null;
  created_at: string;
  updated_at: string;
  /** Set on bulk-imported churches: the website the details came from. */
  source: string;
  source_id: string;
  source_url: string;
  /** False for imported churches until a correction to them is approved. */
  verified: boolean;
  location_quality: "exact" | "approximate";
};

export type Schedule = {
  id: number;
  church_id: number;
  kind: Kind;
  day_of_week: number;
  start_time: string;
  end_time: string;
  language: string;
  notes: string;
  /** Empty = same as the church's rite. */
  rite: Rite | "";
  created_by: number | null;
};

export type Correction = {
  id: number;
  target_type: "church" | "schedule";
  target_id: number;
  action: "update" | "delete";
  proposed: string;
  reason: string;
  status: "pending" | "approved" | "rejected";
  submitted_by: number;
  review_note: string;
  created_at: string;
  reviewed_at: string | null;
};

export type PublicUser = {
  id: number;
  username: string;
  name: string;
  bio: string;
  parish: string;
  created_at: string;
  suspended_at: string | null;
};

/** Cached per request: generateMetadata and the page both load the church. */
export const getChurch = cache(async (id: number) => {
  if (!Number.isInteger(id)) return undefined;
  return db.one<Church>("SELECT * FROM churches WHERE id = $1", [id]);
});

export function getSchedule(id: number) {
  if (!Number.isInteger(id)) return Promise.resolve(undefined);
  return db.one<Schedule>("SELECT * FROM schedules WHERE id = $1", [id]);
}

export function getSchedulesForChurch(churchId: number) {
  return db.all<Schedule>("SELECT * FROM schedules WHERE church_id = $1 ORDER BY kind, day_of_week, start_time", [churchId]);
}

export function searchChurches(q: string, limit = 30) {
  const like = `%${q.replace(/[\\%_]/g, (m) => "\\" + m)}%`;
  return db.all<Church>(
    "SELECT * FROM churches WHERE name ILIKE $1 OR address ILIKE $1 OR city ILIKE $1 OR diocese ILIKE $1 ORDER BY name LIMIT $2",
    [like, limit],
  );
}

/** Every diocese entered so far (case-insensitive), with how many churches it has. */
export function getDioceses() {
  return db.all<{ name: string; churches: number }>(
    `SELECT min(diocese) AS name, COUNT(*)::int AS churches FROM churches
     WHERE diocese <> '' GROUP BY lower(diocese) ORDER BY lower(min(diocese))`,
  );
}

export function getChurchesInDiocese(name: string) {
  return db.all<Church>("SELECT * FROM churches WHERE lower(diocese) = lower($1) ORDER BY city, name", [name]);
}

export type NearbyResult = Church & {
  distance_km: number;
  schedules: Schedule[];
  /** Current day (0 = Sunday) and "HH:MM" time at the church. */
  local_day: number;
  local_time: string;
  /** With day "today": the first matching schedule after today, for when today's are over. */
  later?: { schedule: Schedule; daysAhead: number };
};

/**
 * With day "today", when nothing is left today: the soonest matching schedule
 * on a later day across all nearby churches (earliest day, then time, then distance).
 */
export function soonestLater(results: NearbyResult[]) {
  let best: { church: NearbyResult; schedule: Schedule; daysAhead: number } | undefined;
  for (const r of results) {
    if (!r.later) continue;
    const { schedule, daysAhead } = r.later;
    if (
      !best ||
      daysAhead < best.daysAhead ||
      (daysAhead === best.daysAhead && schedule.start_time < best.schedule.start_time)
    ) {
      best = { church: r, schedule, daysAhead };
    }
  }
  return best && { church_id: best.church.id, church_name: best.church.name, lat: best.church.lat, lng: best.church.lng, distance_km: best.church.distance_km, rite: best.church.rite, schedule: best.schedule, daysAhead: best.daysAhead };
}

/**
 * Churches within radiusKm of (lat, lng), nearest first, each with the
 * schedules matching the filters. `day: "today"` means today *at each church*,
 * in its own time zone. Churches with no matching schedule are dropped when a
 * filter is applied.
 */
export async function findNearby(opts: {
  lat: number;
  lng: number;
  radiusKm: number;
  kind?: Kind;
  day?: number | "today";
  rite?: Rite;
  limit?: number;
}): Promise<NearbyResult[]> {
  const { lat, lng, radiusKm, kind, day, rite, limit = 50 } = opts;
  // Cheap bounding-box prefilter, then exact distance.
  const dLat = radiusKm / 111;
  const dLng = radiusKm / (111 * Math.max(Math.cos((lat * Math.PI) / 180), 0.01));
  const lngMin = lng - dLng;
  const lngMax = lng + dLng;
  // Handle searches that cross the 180° meridian (e.g. Fiji, Kiribati).
  const lngClause = lngMin < -180 || lngMax > 180 ? "(lng >= $3 OR lng <= $4)" : "lng BETWEEN $3 AND $4";
  const lngArgs =
    lngMin < -180 ? [lngMin + 360, lngMax] : lngMax > 180 ? [lngMin, lngMax - 360] : [lngMin, lngMax];
  const candidates = await db.all<Church>(`SELECT * FROM churches WHERE lat BETWEEN $1 AND $2 AND ${lngClause}`, [
    lat - dLat,
    lat + dLat,
    ...lngArgs,
  ]);

  const nearest = candidates
    .map((c) => ({ ...c, distance_km: haversineKm(lat, lng, c.lat, c.lng) }))
    .filter((c) => c.distance_km <= radiusKm)
    .sort((a, b) => a.distance_km - b.distance_km)
    .slice(0, limit);
  if (nearest.length === 0) return [];

  const all = await db.all<Schedule>(
    `SELECT * FROM schedules WHERE church_id = ANY($1::int[]) ${kind ? "AND kind = $2" : ""}
     ORDER BY day_of_week, start_time`,
    kind ? [nearest.map((c) => c.id), kind] : [nearest.map((c) => c.id)],
  );
  const filtering = Boolean(kind || rite || day !== undefined);

  return nearest
    .map((c) => {
      const now = nowIn(c.timezone || "UTC");
      const wantDay = day === "today" ? now.day : day;
      const mine = all.filter((s) => s.church_id === c.id && (!rite || (s.rite || c.rite) === rite));
      const schedules = mine.filter((s) => wantDay === undefined || s.day_of_week === wantDay);
      const later = day === "today" ? nextAfterToday(mine, now.day) : undefined;
      return { ...c, schedules, later, local_day: now.day, local_time: now.time };
    })
    .filter((c) => (filtering ? c.schedules.length > 0 || Boolean(c.later) : true));
}

/** Cached per request: generateMetadata and the page both load the profile. */
export const getUserByUsername = cache((username: string) =>
  db.one<PublicUser>("SELECT id, username, name, bio, parish, created_at, suspended_at FROM users WHERE username = lower($1)", [username]),
);

export function getUserContributions(userId: number) {
  return db.all<{
    id: number;
    kind: string;
    church_id: number | null;
    church_name: string | null;
    description: string;
    points: number;
    created_at: string;
  }>(
    `SELECT c.*, ch.name AS church_name FROM contributions c
     LEFT JOIN churches ch ON ch.id = c.church_id
     WHERE c.user_id = $1 ORDER BY c.created_at DESC, c.id DESC LIMIT 100`,
    [userId],
  );
}

export async function getUserStats(userId: number) {
  const row = (await db.one<Record<string, number>>(
    `SELECT
       COALESCE(SUM(points), 0)::bigint AS points,
       COUNT(*) AS total,
       COUNT(*) FILTER (WHERE kind = 'church_added') AS churches,
       COUNT(*) FILTER (WHERE kind = 'schedule_added') AS schedules,
       COUNT(*) FILTER (WHERE kind = 'correction_approved') AS corrections
     FROM contributions WHERE user_id = $1`,
    [userId],
  ))!;
  return {
    points: row.points,
    total: row.total,
    churches: row.churches,
    schedules: row.schedules,
    corrections: row.corrections,
  };
}

export function getCorrectionsByUser(userId: number) {
  return db.all<Correction>("SELECT * FROM corrections WHERE submitted_by = $1 ORDER BY created_at DESC LIMIT 50", [userId]);
}

export function getPendingCorrections() {
  return db.all<Correction & { submitter: string }>(
    `SELECT c.*, u.username AS submitter FROM corrections c
     JOIN users u ON u.id = c.submitted_by
     WHERE c.status = 'pending' ORDER BY c.created_at ASC`,
  );
}

export async function countPendingCorrections() {
  return (await db.one<{ n: number }>("SELECT COUNT(*) AS n FROM corrections WHERE status = 'pending'"))!.n;
}

export async function getUsernameById(id: number) {
  return db.one<{ username: string; name: string }>("SELECT username, name FROM users WHERE id = $1 AND suspended_at IS NULL", [id]);
}

/**
 * Recent community activity for the home page: one entry per church (its latest
 * contributor), summarising what they did there rather than listing every time.
 */
export function getRecentChurchActivity(limit = 6) {
  return db.all<{
    church_id: number;
    church_name: string;
    city: string;
    timezone: string;
    username: string | null;
    name: string | null;
    last_at: string;
    added: boolean;
    times: number;
    fixes: number;
  }>(
    `WITH per_user AS (
       SELECT church_id, user_id, MAX(created_at) AS last_at,
              BOOL_OR(kind = 'church_added') AS added,
              COUNT(*) FILTER (WHERE kind = 'schedule_added')::int AS times,
              COUNT(*) FILTER (WHERE kind = 'correction_approved')::int AS fixes
       FROM contributions WHERE church_id IS NOT NULL
       GROUP BY church_id, user_id
     ), latest AS (
       SELECT DISTINCT ON (church_id) * FROM per_user ORDER BY church_id, last_at DESC
     )
     SELECT l.church_id, ch.name AS church_name, ch.city, ch.timezone, u.username, u.name,
            l.last_at, l.added, l.times, l.fixes
     FROM latest l
     JOIN churches ch ON ch.id = l.church_id
     LEFT JOIN users u ON u.id = l.user_id AND u.suspended_at IS NULL
     ORDER BY l.last_at DESC LIMIT $1`,
    [limit],
  );
}

/** Churches already listed within `meters` of a point, nearest first (to catch duplicates). */
export async function churchesNear(lat: number, lng: number, meters = 150) {
  const d = meters / 111_000;
  const rows = await db.all<{ id: number; name: string; lat: number; lng: number }>(
    "SELECT id, name, lat, lng FROM churches WHERE lat BETWEEN $1 AND $2 AND lng BETWEEN $3 AND $4",
    [lat - d, lat + d, lng - d * 3, lng + d * 3],
  );
  return rows
    .map((r) => ({ id: r.id, name: r.name, meters: Math.round(haversineKm(lat, lng, r.lat, r.lng) * 1000) }))
    .filter((r) => r.meters <= meters)
    .sort((a, b) => a.meters - b.meters);
}

/**
 * The diocese most same-rite churches near a point belong to (within ~15 km),
 * nearest church breaking ties. Undefined if none nearby has one.
 */
export async function suggestDiocese(lat: number, lng: number, rites: Rite[], radiusKm = 15) {
  const d = radiusKm / 111;
  const dl = radiusKm / (111 * Math.max(Math.cos((lat * Math.PI) / 180), 0.01));
  const rows = await db.all<{ diocese: string; lat: number; lng: number }>(
    `SELECT diocese, lat, lng FROM churches
     WHERE diocese <> '' AND rite = ANY($5::text[])
       AND lat BETWEEN $1 AND $2 AND lng BETWEEN $3 AND $4`,
    [lat - d, lat + d, lng - dl, lng + dl, rites],
  );
  const tally = new Map<string, { name: string; n: number; nearest: number }>();
  for (const r of rows) {
    const km = haversineKm(lat, lng, r.lat, r.lng);
    if (km > radiusKm) continue;
    const key = r.diocese.toLowerCase();
    const t = tally.get(key) ?? { name: r.diocese, n: 0, nearest: Infinity };
    t.n++;
    t.nearest = Math.min(t.nearest, km);
    tally.set(key, t);
  }
  const best = [...tally.values()].sort((a, b) => b.n - a.n || a.nearest - b.nearest)[0];
  return best ? { diocese: best.name, churches: best.n } : undefined;
}

/** Dioceses already used by churches of these rites. */
export function getDiocesesForRites(rites: Rite[]) {
  return db.all<{ name: string }>(
    `SELECT min(diocese) AS name FROM churches WHERE diocese <> '' AND rite = ANY($1::text[])
     GROUP BY lower(diocese) ORDER BY lower(min(diocese))`,
    [rites],
  );
}

/**
 * The next Holy Mass at each church, in the church's own time zone: later today,
 * else the first one on a coming day. Keyed by church id.
 */
export async function nextMassFor(churches: { church_id: number; timezone: string }[]) {
  const out = new Map<number, { start_time: string; daysAhead: number; day_of_week: number }>();
  if (churches.length === 0) return out;
  const rows = await db.all<{ church_id: number; day_of_week: number; start_time: string }>(
    "SELECT church_id, day_of_week, start_time FROM schedules WHERE kind = 'mass' AND church_id = ANY($1::int[]) ORDER BY start_time",
    [churches.map((c) => c.church_id)],
  );
  for (const c of churches) {
    const mine = rows.filter((r) => r.church_id === c.church_id);
    const now = nowIn(c.timezone || "UTC");
    const today = mine.find((r) => r.day_of_week === now.day && r.start_time >= now.time);
    if (today) {
      out.set(c.church_id, { start_time: today.start_time, daysAhead: 0, day_of_week: now.day });
      continue;
    }
    const later = nextAfterToday(mine, now.day);
    if (later) out.set(c.church_id, { start_time: later.schedule.start_time, daysAhead: later.daysAhead, day_of_week: later.schedule.day_of_week });
  }
  return out;
}
