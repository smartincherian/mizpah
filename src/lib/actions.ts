"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db, tx, type Db } from "./db";
import { canChangeRole, canEditSettings, canSetInviteLimit, canSuspend, isRole, isStaff, type Role } from "./roles";
import {
  createSession,
  destroySession,
  hashPassword,
  requireAdmin,
  requireSuperadmin,
  requireUser,
  verifyPassword,
} from "./auth";
import { KINDS, KIND_LABEL, DAYS, POINTS, isRite, type Kind, type Rite } from "./constants";
import { timezoneFor } from "./tz";
import { getChurch, getSchedule } from "./data";
import { getSettings, setSetting } from "./settings";
import { INVITE_ONLY_MESSAGE, countSuperadmins, lockOpenInvite, markInviteUsed, noMembersYet } from "./members";
import { canCreateInvite, expiryFrom, inviteAllowance, newInviteToken } from "./invites";
import { parsePost } from "./posts-rules";

export type FormState = { error?: string; ok?: string } | undefined;

// ---------- helpers ----------

function str(fd: FormData, key: string, max = 300): string {
  const v = fd.get(key);
  return typeof v === "string" ? v.trim().slice(0, max) : "";
}

function safeNext(next: string): string {
  return next.startsWith("/") && !next.startsWith("//") ? next : "/";
}

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

type ChurchFields = {
  name: string;
  address: string;
  city: string;
  lat: number;
  lng: number;
  phone: string;
  website: string;
  rite: Rite;
  diocese: string;
};

function parseChurch(fd: FormData): ChurchFields | string {
  const name = str(fd, "name", 150);
  const address = str(fd, "address", 300);
  const city = str(fd, "city", 100);
  const phone = str(fd, "phone", 40);
  let website = str(fd, "website", 300);
  const lat = Number(fd.get("lat"));
  const lng = Number(fd.get("lng"));
  const rite = str(fd, "rite") || "latin";
  const diocese = str(fd, "diocese", 120).replace(/\s+/g, " ");
  if (!name) return "Church name is required.";
  if (!isRite(rite)) return "Choose the church's rite.";
  if (!address) return "Address is required.";
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180 || (lat === 0 && lng === 0))
    return "Pick the church location on the map.";
  if (website && !/^https?:\/\//i.test(website)) website = `https://${website}`;
  return { name, address, city, lat, lng, phone, website, rite, diocese };
}

type ScheduleFields = {
  kind: Kind;
  start_time: string;
  end_time: string;
  language: string;
  notes: string;
  rite: Rite | "";
};

function parseScheduleCommon(fd: FormData): ScheduleFields | string {
  const kind = str(fd, "kind") as Kind;
  const start_time = str(fd, "start_time", 5);
  const end_time = str(fd, "end_time", 5);
  if (!KINDS.includes(kind)) return "Choose Mass, Confession or Adoration.";
  if (!TIME_RE.test(start_time)) return "Start time is required.";
  if (end_time && !TIME_RE.test(end_time)) return "End time is invalid.";
  if (end_time && end_time <= start_time) return "End time must be after start time.";
  const rite = str(fd, "rite");
  if (rite && !isRite(rite)) return "Unknown rite.";
  return { kind, start_time, end_time, language: str(fd, "language", 60), notes: str(fd, "notes", 300), rite: rite as Rite | "" };
}

async function addContribution(
  t: Db,
  userId: number,
  kind: keyof typeof POINTS,
  churchId: number | null,
  description: string,
  points: number = POINTS[kind],
) {
  await t.run("INSERT INTO contributions (user_id, kind, church_id, description, points) VALUES ($1, $2, $3, $4, $5)", [
    userId,
    kind,
    churchId,
    description,
    points,
  ]);
}

// ---------- auth ----------

export async function register(_: FormState, fd: FormData): Promise<FormState> {
  const name = str(fd, "name", 80);
  const username = str(fd, "username", 30).toLowerCase();
  const email = str(fd, "email", 200).toLowerCase();
  const password = typeof fd.get("password") === "string" ? (fd.get("password") as string) : "";
  if (!name) return { error: "Please enter your name." };
  if (!/^[a-z0-9_]{3,30}$/.test(username))
    return { error: "Username must be 3–30 characters: letters, numbers or underscore." };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "Please enter a valid email." };
  if (password.length < 8) return { error: "Password must be at least 8 characters." };

  const invite = str(fd, "invite", 200);
  // Hash before taking the users table lock: scrypt is slow and synchronous.
  const passwordHash = hashPassword(password);
  let userId: number | null;
  try {
    userId = await tx(async (t) => {
      // Serialise sign-ups so two "first" accounts cannot both become superadmin.
      await t.run("LOCK TABLE users IN SHARE ROW EXCLUSIVE MODE");
      if (await noMembersYet(t)) {
        // The very first account becomes the superadmin, no invite needed.
        const row = await t.one<{ id: number }>(
          `INSERT INTO users (username, email, name, password_hash, role, is_admin)
           VALUES ($1, $2, $3, $4, 'superadmin', TRUE) RETURNING id`,
          [username, email, name, passwordHash],
        );
        return row!.id;
      }
      const inv = await lockOpenInvite(t, invite);
      if (!inv) return null;
      const row = await t.one<{ id: number }>(
        `INSERT INTO users (username, email, name, password_hash, role, is_admin, invited_by)
         VALUES ($1, $2, $3, $4, 'user', FALSE, $5) RETURNING id`,
        [username, email, name, passwordHash, inv.created_by],
      );
      await markInviteUsed(t, inv.id, row!.id);
      return row!.id;
    });
  } catch (e) {
    if ((e as { code?: string }).code === "23505") return { error: "That username or email is already registered." };
    throw e;
  }
  if (userId === null) return { error: INVITE_ONLY_MESSAGE };
  await createSession(userId);
  redirect(safeNext(str(fd, "next")));
}

export async function login(_: FormState, fd: FormData): Promise<FormState> {
  const id = str(fd, "identifier", 200).toLowerCase();
  const password = typeof fd.get("password") === "string" ? (fd.get("password") as string) : "";
  const user = await db.one<{ id: number; password_hash: string; suspended_at: string | null }>(
    "SELECT id, password_hash, suspended_at FROM users WHERE email = $1 OR username = $1",
    [id],
  );
  if (!user || !verifyPassword(password, user.password_hash))
    return { error: "Incorrect username/email or password." };
  if (user.suspended_at)
    return { error: "This account is suspended. Contact an admin if you think this is a mistake." };
  await createSession(user.id);
  redirect(safeNext(str(fd, "next")));
}

export async function logout() {
  await destroySession();
  redirect("/");
}

export async function updateProfile(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser("/me");
  const name = str(fd, "name", 80);
  if (!name) return { error: "Name is required." };
  await db.run("UPDATE users SET name = $1, bio = $2, parish = $3 WHERE id = $4", [
    name,
    str(fd, "bio", 500),
    str(fd, "parish", 150),
    user.id,
  ]);
  revalidatePath(`/u/${user.username}`);
  redirect(`/u/${user.username}`);
}

// ---------- churches & schedules ----------

export async function createChurch(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser("/churches/new");
  const c = parseChurch(fd);
  if (typeof c === "string") return { error: c };
  const id = await tx(async (t) => {
    const row = await t.one<{ id: number }>(
      `INSERT INTO churches (name, address, city, lat, lng, phone, website, rite, diocese, timezone, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) RETURNING id`,
      [c.name, c.address, c.city, c.lat, c.lng, c.phone, c.website, c.rite, c.diocese, timezoneFor(c.lat, c.lng), user.id],
    );
    await addContribution(t, user.id, "church_added", row!.id, `Added ${c.name}`);
    return row!.id;
  });
  redirect(`/churches/${id}`);
}

export async function addSchedules(_: FormState, fd: FormData): Promise<FormState> {
  const churchId = Number(fd.get("church_id"));
  const user = await requireUser(`/churches/${churchId}`);
  const church = await getChurch(churchId);
  if (!church) return { error: "Church not found." };
  const s = parseScheduleCommon(fd);
  if (typeof s === "string") return { error: s };
  const days = [
    ...new Set(
      fd
        .getAll("days")
        .map(Number)
        .filter((d) => Number.isInteger(d) && d >= 0 && d <= 6),
    ),
  ].sort();
  if (days.length === 0) return { error: "Select at least one day." };

  const added = await tx(async (t) => {
    let n = 0;
    for (const d of days) {
      const dup = await t.one(
        "SELECT 1 FROM schedules WHERE church_id = $1 AND kind = $2 AND day_of_week = $3 AND start_time = $4",
        [churchId, s.kind, d, s.start_time],
      );
      if (dup) continue;
      await t.run(
        `INSERT INTO schedules (church_id, kind, day_of_week, start_time, end_time, language, notes, rite, created_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [churchId, s.kind, d, s.start_time, s.end_time, s.language, s.notes, s.rite, user.id],
      );
      n++;
    }
    if (n > 0) {
      const dayText = days.length === 7 ? "daily" : days.map((d) => DAYS[d].slice(0, 3)).join(", ");
      // One contribution entry per submission, points scaled by number of times added.
      await addContribution(
        t,
        user.id,
        "schedule_added",
        churchId,
        `Added ${KIND_LABEL[s.kind]} ${s.start_time} (${dayText}) at ${church.name}`,
        POINTS.schedule_added * n,
      );
    }
    return n;
  });
  revalidatePath(`/churches/${churchId}`);
  if (added === 0) return { error: "Those times are already listed for this church." };
  return { ok: `Added ${added} ${KIND_LABEL[s.kind]} ${added > 1 ? "times" : "time"}. Thank you!` };
}

// ---------- corrections ----------

const SENT = { ok: "Thanks! Your correction has been sent for review. You can follow it on your profile." };
const SAVED = { ok: "Saved. The change is live." };

/** Record a correction; an admin's own correction is approved on the spot. */
async function fileCorrection(
  user: { id: number; role: Role },
  target: "church" | "schedule",
  targetId: number,
  action: "update" | "delete",
  proposed: Record<string, unknown> | null,
  reason: string,
): Promise<FormState> {
  const row = await db.one<{ id: number }>(
    "INSERT INTO corrections (target_type, target_id, action, proposed, reason, submitted_by) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id",
    [target, targetId, action, JSON.stringify(proposed ?? {}), reason, user.id],
  );
  if (!isStaff(user.role) || !row) return SENT;
  await tx((t) => applyCorrection(t, row.id, user.id, "Edited by an admin"));
  revalidatePath("/", "layout");
  return SAVED;
}

export async function submitChurchCorrection(_: FormState, fd: FormData): Promise<FormState> {
  const churchId = Number(fd.get("church_id"));
  const user = await requireUser(`/churches/${churchId}/correct`);
  const church = await getChurch(churchId);
  if (!church) return { error: "Church not found." };
  const reason = str(fd, "reason", 500) || (isStaff(user.role) ? "Edited by an admin" : "");
  if (!reason) return { error: "Please explain the correction so a reviewer can check it." };

  if (str(fd, "action") === "delete") {
    return fileCorrection(user, "church", churchId, "delete", null, reason);
  } else {
    const c = parseChurch(fd);
    if (typeof c === "string") return { error: c };
    const changes: Record<string, unknown> = {};
    for (const k of Object.keys(c) as (keyof ChurchFields)[]) {
      if (c[k] !== church[k]) changes[k] = c[k];
    }
    if (Object.keys(changes).length === 0) return { error: "You haven't changed anything." };
    return fileCorrection(user, "church", churchId, "update", changes, reason);
  }
}

export async function submitScheduleCorrection(_: FormState, fd: FormData): Promise<FormState> {
  const scheduleId = Number(fd.get("schedule_id"));
  const user = await requireUser(`/schedules/${scheduleId}/correct`);
  const sch = await getSchedule(scheduleId);
  if (!sch) return { error: "That time no longer exists." };
  const reason = str(fd, "reason", 500) || (isStaff(user.role) ? "Edited by an admin" : "");
  if (!reason) return { error: "Please explain the correction so a reviewer can check it." };

  if (str(fd, "action") === "delete") {
    return fileCorrection(user, "schedule", scheduleId, "delete", null, reason);
  } else {
    const s = parseScheduleCommon(fd);
    if (typeof s === "string") return { error: s };
    const day = Number(fd.get("day_of_week"));
    if (!Number.isInteger(day) || day < 0 || day > 6) return { error: "Choose a day." };
    const next = { ...s, day_of_week: day };
    const changes: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(next)) {
      if (v !== sch[k as keyof typeof sch]) changes[k] = v;
    }
    if (Object.keys(changes).length === 0) return { error: "You haven't changed anything." };
    return fileCorrection(user, "schedule", scheduleId, "update", changes, reason);
  }
}

const CHURCH_COLS = new Set(["name", "address", "city", "lat", "lng", "phone", "website", "rite", "diocese"]);
const SCHEDULE_COLS = new Set(["kind", "day_of_week", "start_time", "end_time", "language", "notes", "rite"]);


type Tx = Parameters<Parameters<typeof tx>[0]>[0];

/** Apply a pending correction and mark it approved (used by Review, and by admins' own edits). */
async function applyCorrection(t: Tx, id: number, reviewerId: number, note: string) {
  // Lock the row so two reviewers can't approve the same correction twice.
  const corr = await t.one<{
    target_type: string;
    target_id: number;
    action: string;
    proposed: string;
    submitted_by: number;
  }>("SELECT * FROM corrections WHERE id = $1 AND status = 'pending' FOR UPDATE", [id]);
  if (!corr) return;

  const table = corr.target_type === "church" ? "churches" : "schedules";
  const allowed = corr.target_type === "church" ? CHURCH_COLS : SCHEDULE_COLS;
  let churchId: number | null = null;
  let label = "";
  if (corr.target_type === "church") {
    const c = await t.one<{ id: number; name: string }>("SELECT id, name FROM churches WHERE id = $1", [corr.target_id]);
    churchId = c?.id ?? null;
    label = c?.name ?? "a church";
  } else {
    const row = await t.one<{ kind: Kind; church_id: number; name: string }>(
      "SELECT s.kind, s.church_id, c.name FROM schedules s JOIN churches c ON c.id = s.church_id WHERE s.id = $1",
      [corr.target_id],
    );
    churchId = row?.church_id ?? null;
    label = row ? `${KIND_LABEL[row.kind]} timing at ${row.name}` : "a timing";
  }

  if (corr.action === "delete") {
    await t.run(`DELETE FROM ${table} WHERE id = $1`, [corr.target_id]);
    if (corr.target_type === "church") churchId = null;
  } else {
    const changes = JSON.parse(corr.proposed) as Record<string, string | number>;
    const keys = Object.keys(changes).filter((k) => allowed.has(k));
    if (keys.length) {
      await t.run(
        `UPDATE ${table} SET ${keys.map((k, i) => `${k} = $${i + 1}`).join(", ")}, updated_at = now() WHERE id = $${keys.length + 1}`,
        [...keys.map((k) => changes[k]), corr.target_id],
      );
      if (corr.target_type === "church" && (keys.includes("lat") || keys.includes("lng"))) {
        const moved = await t.one<{ lat: number; lng: number }>("SELECT lat, lng FROM churches WHERE id = $1", [corr.target_id]);
        if (moved) {
          await t.run("UPDATE churches SET timezone = $1, location_quality = 'exact' WHERE id = $2", [
            timezoneFor(moved.lat, moved.lng),
            corr.target_id,
          ]);
        }
      }
    }
    // A reviewed correction means someone has checked an imported church.
    if (corr.target_type === "church") await t.run("UPDATE churches SET verified = TRUE WHERE id = $1", [corr.target_id]);
  }
  await t.run(
    "UPDATE corrections SET status = 'approved', reviewed_by = $1, review_note = $2, reviewed_at = now() WHERE id = $3",
    [reviewerId, note, id],
  );
  await addContribution(
    t,
    corr.submitted_by,
    "correction_approved",
    churchId,
    `${corr.action === "delete" ? "Removed outdated" : "Corrected"} ${label}`,
  );
}

export async function reviewCorrection(fd: FormData) {
  const admin = await requireAdmin();
  const id = Number(fd.get("id"));
  const decision = str(fd, "decision");
  const note = str(fd, "note", 500);
  if (!Number.isInteger(id)) redirect("/admin");

  if (decision === "reject") {
    await db.run(
      "UPDATE corrections SET status = 'rejected', reviewed_by = $1, review_note = $2, reviewed_at = now() WHERE id = $3 AND status = 'pending'",
      [admin.id, note, id],
    );
    redirect("/admin");
  }

  await tx((t) => applyCorrection(t, id, admin.id, note));
  redirect("/admin");
}

// ---------- invites ----------

export async function createInvite(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser("/invite");
  const label = str(fd, "label", 60);
  const settings = await getSettings();
  const made = await tx(async (t) => {
    // Lock the member's row so two quick clicks can't both pass the limit check.
    const me = await t.one<{ role: Role; invite_limit: number | null }>(
      "SELECT role, invite_limit FROM users WHERE id = $1 AND suspended_at IS NULL FOR NO KEY UPDATE",
      [user.id],
    );
    if (!me) return false;
    const open = await t.one<{ n: number }>(
      "SELECT COUNT(*)::int AS n FROM invites WHERE created_by = $1 AND used_at IS NULL AND revoked_at IS NULL AND expires_at > now()",
      [user.id],
    );
    if (!canCreateInvite(open?.n ?? 0, inviteAllowance(me.role, me.invite_limit, settings))) return false;
    await t.run("INSERT INTO invites (token, created_by, label, expires_at) VALUES ($1, $2, $3, $4)", [
      newInviteToken(),
      user.id,
      label,
      expiryFrom(new Date()),
    ]);
    return true;
  });
  if (!made)
    return { error: "You've used all your open invites. Wait for one to be used or expire, or revoke one." };
  revalidatePath("/invite");
  return { ok: "Invite link created." };
}

export async function revokeInvite(fd: FormData): Promise<void> {
  const user = await requireUser("/invite");
  const id = Number(fd.get("id"));
  if (Number.isInteger(id)) {
    await db.run(
      "UPDATE invites SET revoked_at = now() WHERE id = $1 AND created_by = $2 AND used_at IS NULL AND revoked_at IS NULL",
      [id, user.id],
    );
  }
  revalidatePath("/invite");
}

// ---------- admin: members and settings ----------

type Person = { id: number; role: Role };

async function lockPerson(t: Db, id: number): Promise<Person | undefined> {
  return t.one<Person>("SELECT id, role FROM users WHERE id = $1 FOR NO KEY UPDATE", [id]);
}

export async function setSuspended(fd: FormData): Promise<void> {
  const session = await requireAdmin();
  const id = Number(fd.get("id"));
  const suspend = fd.get("suspend") === "1";
  if (!Number.isInteger(id)) return;
  await tx(async (t) => {
    // Actor and target are read fresh; the session's role may be stale.
    // Same lock order as changeRole: active superadmin rows first, then the target.
    await t.run("SELECT id FROM users WHERE role = 'superadmin' AND suspended_at IS NULL ORDER BY id FOR NO KEY UPDATE");
    const actor = await t.one<Person>("SELECT id, role FROM users WHERE id = $1 AND suspended_at IS NULL", [session.id]);
    const target = await lockPerson(t, id);
    if (!actor || !target) return;
    // The last-active-superadmin guard only matters when suspending.
    const active = suspend ? await countSuperadmins(t) : Infinity;
    if (!canSuspend(actor, target, active)) return;
    if (suspend) {
      await t.run("UPDATE users SET suspended_at = COALESCE(suspended_at, now()) WHERE id = $1", [id]);
      await t.run("DELETE FROM sessions WHERE user_id = $1", [id]);
      await t.run(
        "UPDATE invites SET revoked_at = now() WHERE created_by = $1 AND used_at IS NULL AND revoked_at IS NULL",
        [id],
      );
    } else {
      await t.run("UPDATE users SET suspended_at = NULL WHERE id = $1", [id]);
    }
  });
  revalidatePath("/admin/members");
}

export async function changeRole(fd: FormData): Promise<void> {
  const session = await requireSuperadmin();
  const id = Number(fd.get("id"));
  const to = fd.get("role");
  if (!Number.isInteger(id) || !isRole(to)) return;
  await tx(async (t) => {
    // Lock the superadmin rows so two demotions can't both see "more than one left".
    await t.run("SELECT id FROM users WHERE role = 'superadmin' AND suspended_at IS NULL ORDER BY id FOR NO KEY UPDATE");
    const actor = await t.one<Person>("SELECT id, role FROM users WHERE id = $1 AND suspended_at IS NULL", [session.id]);
    const target = await lockPerson(t, id);
    if (!actor || !target) return;
    if (!canChangeRole(actor, target, to, await countSuperadmins(t))) return;
    await t.run("UPDATE users SET role = $1, is_admin = ($1 <> 'user') WHERE id = $2", [to, id]);
  });
  revalidatePath("/admin/members");
}

export async function setInviteLimit(fd: FormData): Promise<void> {
  const session = await requireSuperadmin();
  const id = Number(fd.get("id"));
  const raw = str(fd, "limit", 10);
  if (!Number.isInteger(id)) return;
  let limit: number | null = null;
  if (raw !== "") {
    if (!/^\d+$/.test(raw)) return;
    limit = Number(raw);
    if (limit > 1000) return;
  }
  const actor = await db.one<{ role: Role }>("SELECT role FROM users WHERE id = $1 AND suspended_at IS NULL", [session.id]);
  if (!actor || !canSetInviteLimit(actor.role)) return;
  // Superadmins have no invite limit, so an override would do nothing.
  await db.run("UPDATE users SET invite_limit = $1 WHERE id = $2 AND role <> 'superadmin'", [limit, id]);
  revalidatePath("/admin/members");
}

export async function saveSettings(_: FormState, fd: FormData): Promise<FormState> {
  const session = await requireSuperadmin();
  const actor = await db.one<{ role: Role }>("SELECT role FROM users WHERE id = $1 AND suspended_at IS NULL", [session.id]);
  if (!actor || !canEditSettings(actor.role)) return { error: "Only a superadmin can change settings." };
  const values: number[] = [];
  for (const key of ["invite_limit_user", "invite_limit_admin"] as const) {
    const raw = str(fd, key, 10);
    if (!/^\d+$/.test(raw) || Number(raw) > 1000) return { error: "Enter a whole number from 0 to 1000 for each limit." };
    values.push(Number(raw));
  }
  await setSetting("invite_limit_user", values[0]);
  await setSetting("invite_limit_admin", values[1]);
  revalidatePath("/admin/settings");
  return { ok: "Settings saved." };
}

// ---------- community: posts, Hail Marys, buddies ----------

function postFields(fd: FormData) {
  const get = (k: string) => {
    const v = fd.get(k);
    return typeof v === "string" ? v.slice(0, 6000) : "";
  };
  return parsePost({
    title: get("title"),
    body: get("body"),
    language: get("language"),
    tag: get("tag"),
    verse_text: get("verse_text"),
    verse_ref: get("verse_ref"),
    anonymous: get("anonymous"),
  });
}

export async function createPost(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser("/community");
  const p = postFields(fd);
  if (typeof p === "string") return { error: p };
  const row = await db.one<{ id: number }>(
    `INSERT INTO posts (author_id, title, body, language, tag, verse_text, verse_ref, anonymous)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
    [user.id, p.title, p.body, p.language, p.tag, p.verse_text, p.verse_ref, p.anonymous],
  );
  revalidatePath("/community");
  revalidatePath(`/u/${user.username}`);
  redirect(`/community/posts/${row!.id}`);
}

export async function updatePost(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser("/community");
  const id = Number(fd.get("id"));
  if (!Number.isInteger(id)) return { error: "That post no longer exists." };
  const p = postFields(fd);
  if (typeof p === "string") return { error: p };
  const row = await db.one<{ id: number }>(
    `UPDATE posts SET title = $1, body = $2, language = $3, tag = $4, verse_text = $5, verse_ref = $6,
            anonymous = $7, updated_at = now()
     WHERE id = $8 AND author_id = $9 AND hidden_at IS NULL RETURNING id`,
    [p.title, p.body, p.language, p.tag, p.verse_text, p.verse_ref, p.anonymous, id, user.id],
  );
  if (!row) return { error: "You can't edit this post." };
  revalidatePath("/community");
  revalidatePath(`/u/${user.username}`);
  redirect(`/community/posts/${id}`);
}

export async function deletePost(fd: FormData): Promise<void> {
  const user = await requireUser("/community");
  const id = Number(fd.get("id"));
  if (Number.isInteger(id)) await db.run("DELETE FROM posts WHERE id = $1 AND author_id = $2", [id, user.id]);
  revalidatePath("/community");
  revalidatePath(`/u/${user.username}`);
  redirect("/community");
}

/** Pray (or undo) a Hail Mary for someone else's visible post. */
export async function toggleHailMary(fd: FormData): Promise<void> {
  const user = await requireUser("/community");
  const id = Number(fd.get("id"));
  if (!Number.isInteger(id)) return;
  if (fd.get("prayed") === "1") {
    await db.run("DELETE FROM hail_marys WHERE post_id = $1 AND user_id = $2", [id, user.id]);
  } else {
    await db.run(
      `INSERT INTO hail_marys (post_id, user_id)
       SELECT p.id, $2 FROM posts p JOIN users u ON u.id = p.author_id
       WHERE p.id = $1 AND p.author_id <> $2 AND p.hidden_at IS NULL AND u.suspended_at IS NULL
       ON CONFLICT DO NOTHING`,
      [id, user.id],
    );
  }
  revalidatePath("/community");
  revalidatePath(`/community/posts/${id}`);
}

/** Add or remove someone as a buddy. One-way; they are not told. */
export async function toggleBuddy(fd: FormData): Promise<void> {
  const user = await requireUser("/community");
  const id = Number(fd.get("id"));
  const username = str(fd, "username", 40);
  if (!Number.isInteger(id) || id === user.id) return;
  if (fd.get("added") === "1") {
    await db.run("DELETE FROM buddies WHERE user_id = $1 AND buddy_id = $2", [user.id, id]);
  } else {
    await db.run(
      `INSERT INTO buddies (user_id, buddy_id)
       SELECT $1, id FROM users WHERE id = $2 AND suspended_at IS NULL ON CONFLICT DO NOTHING`,
      [user.id, id],
    );
  }
  revalidatePath("/community");
  if (username) revalidatePath(`/u/${username}`);
}
