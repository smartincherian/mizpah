# Stage 1: Roles, Invite-only Joining, Members-only Community — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make Mizpah invite-only with three roles, hide every person-related page and name from logged-out visitors, make points private, and add admin screens for members and settings, plus the About page.

**Architecture:** Pure rule modules (`src/lib/roles.ts`, `src/lib/invites.ts`) hold every permission and invite decision and are unit-tested with `node --test`. Database changes go in the idempotent `SCHEMA` string in `src/lib/db.ts`; queries in `src/lib/data.ts` and a new `src/lib/members.ts`; mutations as Server Actions. Pages follow the existing App Router + Tailwind patterns (`sheet`, `card`, `btn`, `h-display` classes).

**Tech Stack:** Next.js 16.4 App Router (read `node_modules/next/dist/docs/` before writing Next code: AGENTS.md), React 19.3, `pg` on Neon, Tailwind 4, Node 26 (`node --test` with built-in TypeScript type stripping).

**Spec:** `docs/superpowers/specs/2026-12-02-catholic-buddies-community-design.md` (sections 7.1, 7.2, 7.3, 7.11, 7.13, 7.14; stage 1 and the About part of stage 6).

## Global Constraints

- Logged-out visitors see only churches, Mass/Confession/Adoration times and dioceses. No person's name, username, profile, points or contribution is shown to them anywhere.
- No personal contact details (email, phone) are ever shown to anyone but their owner.
- No number about a person (points, contribution counts, buddy counts, invites used) is shown to anyone but that person. Admin screens are the only exception.
- Roles are never shown publicly (no badges).
- Invite links: single-use, expire 30 days after creation, revocable by their creator while unused.
- Open-invite allowance: `user` 10, `admin` 10, `superadmin` unlimited; per-user override set by a superadmin. "Open" = not used, not expired, not revoked. Demotion keeps already-created links valid.
- Invite-only copy (exact): "Mizpah is invite-only for now. Ask a Catholic friend for an invite."
- Members-only panel copy (exact): "This is where Catholic buddies share how they met Jesus. Members only. Ask a friend for an invite." with a **Log in** button.
- The app is described as being "for Catholics", never as officially "Catholic". Tagline (exact): "A place of prayer for Catholic buddies."
- Disclaimer (exact): "An independent initiative by lay Catholics. Not an official website of the Catholic Church or any diocese."
- Pages showing people (`/u/*`, `/community`, `/join/*`, `/invite`) send `robots: { index: false, follow: false }`.
- Schema changes are idempotent (`IF NOT EXISTS`) and live in the `SCHEMA` string in `src/lib/db.ts`.
- Never test against the production database. Manual checks use a local database: `createdb mizpah_dev` then `DATABASE_URL=postgres://localhost/mizpah_dev npm run dev`. A variable set in the shell overrides `.env.local`.

## Review Focus

1. **Two people open the same invite link and register at the same moment.** Exactly one account is created; the other sees the invite-only message. Pinned by the `FOR UPDATE` lock in Task 5 and its manual check.
2. **An existing member with no invite clicks "Continue with Google".** They must still log in, including the existing "same email, first Google sign-in" linking path. Pinned by a manual check in Task 5.
3. **A suspended member who is already logged in.** Their next request must treat them as logged out, and logging in again must fail with a clear message. Pinned by `getCurrentUser` filtering and a manual check in Task 3.
4. **The last superadmin demotes or suspends themself.** It must be refused. Pinned by `canChangeRole` and `canSuspend` tests in Task 1.
5. **An admin posts a crafted form to suspend or demote another admin or superadmin.** Refused on the server, not only hidden in the UI. Pinned by `canSuspend` tests in Task 1 and the server-side checks in Task 7.

---

### Task 1: Test runner and role rules

**Files:**
- Modify: `package.json` (scripts), `tsconfig.json` (compilerOptions)
- Create: `src/lib/roles.ts`, `src/lib/roles.test.ts`

**Interfaces:**
- Produces (all in `src/lib/roles.ts`, no imports):
  - `type Role = "superadmin" | "admin" | "user"`
  - `const ROLES: readonly Role[]`
  - `isRole(v: unknown): v is Role`
  - `isStaff(role: Role): boolean` (admin or superadmin)
  - `canSuspend(actor: { id: number; role: Role }, target: { id: number; role: Role }): boolean`
  - `canChangeRole(actor: { id: number; role: Role }, target: { id: number; role: Role }, to: Role, superadminCount: number): boolean`
  - `canSetInviteLimit(actorRole: Role): boolean`, `canEditSettings(actorRole: Role): boolean`

- [ ] **Step 1: Add the test script and TS option**

`package.json` scripts: `"test": "node --test \"src/**/*.test.ts\""`.
`tsconfig.json` compilerOptions: `"allowImportingTsExtensions": true` (tests and pure modules import each other with `.ts` extensions, which Node requires).

- [ ] **Step 2: Write the failing tests** in `src/lib/roles.test.ts`

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { isStaff, isRole, canSuspend, canChangeRole, canSetInviteLimit, canEditSettings } from "./roles.ts";

const su = { id: 1, role: "superadmin" as const };
const su2 = { id: 2, role: "superadmin" as const };
const ad = { id: 3, role: "admin" as const };
const ad2 = { id: 4, role: "admin" as const };
const us = { id: 5, role: "user" as const };

test("isStaff / isRole", () => {
  assert.equal(isStaff("superadmin"), true);
  assert.equal(isStaff("admin"), true);
  assert.equal(isStaff("user"), false);
  assert.equal(isRole("admin"), true);
  assert.equal(isRole("owner"), false);
});

test("admins suspend only normal users; superadmins suspend anyone but themselves", () => {
  assert.equal(canSuspend(ad, us), true);
  assert.equal(canSuspend(ad, ad2), false);
  assert.equal(canSuspend(ad, su), false);
  assert.equal(canSuspend(us, us), false);
  assert.equal(canSuspend(su, ad), true);
  assert.equal(canSuspend(su, su2), true);
  assert.equal(canSuspend(su, su), false);
});

test("only superadmins change roles; the last superadmin cannot be demoted", () => {
  assert.equal(canChangeRole(ad, us, "admin", 1), false);
  assert.equal(canChangeRole(su, us, "admin", 1), true);
  assert.equal(canChangeRole(su, ad, "superadmin", 1), true);
  assert.equal(canChangeRole(su, su2, "admin", 2), true);
  assert.equal(canChangeRole(su, su, "admin", 1), false);
  assert.equal(canChangeRole(su, su, "admin", 2), true);
  assert.equal(canChangeRole(su, us, "user", 1), false); // no-op change refused
});

test("settings and invite limits are superadmin-only", () => {
  assert.equal(canSetInviteLimit("superadmin"), true);
  assert.equal(canSetInviteLimit("admin"), false);
  assert.equal(canEditSettings("superadmin"), true);
  assert.equal(canEditSettings("admin"), false);
});
```

- [ ] **Step 3: Run and see it fail**

Run: `npm test`
Expected: FAIL, cannot find module `./roles.ts`.

- [ ] **Step 4: Implement `src/lib/roles.ts`** with the signatures above. `canChangeRole` is false when `to === target.role`, or when the target is a superadmin being demoted and `superadminCount <= 1`.

- [ ] **Step 5: Run the tests and see them pass**

Run: `npm test`
Expected: all tests in `roles.test.ts` pass.

- [ ] **Step 6: Commit**

```bash
git add package.json tsconfig.json src/lib/roles.ts src/lib/roles.test.ts
git commit -m "Add role rules with node --test"
```

### Task 2: Invite rules and settings defaults

**Files:**
- Create: `src/lib/invites.ts`, `src/lib/invites.test.ts`

**Interfaces:**
- Consumes: `Role` from `./roles.ts`
- Produces (in `src/lib/invites.ts`, imports only `node:crypto` and `./roles.ts`):
  - `const INVITE_DAYS = 30`
  - `type InviteSettings = { invite_limit_user: number; invite_limit_admin: number }`
  - `const DEFAULT_INVITE_SETTINGS: InviteSettings = { invite_limit_user: 10, invite_limit_admin: 10 }`
  - `type InviteRow = { expires_at: string; used_at: string | null; revoked_at: string | null }`
  - `type InviteStatus = "open" | "used" | "expired" | "revoked"`
  - `inviteStatus(row: InviteRow, now?: Date): InviteStatus` (used beats revoked beats expired)
  - `inviteAllowance(role: Role, override: number | null, settings: InviteSettings): number | null` (`null` = unlimited; superadmin is always `null`; a non-null override wins for user/admin)
  - `canCreateInvite(openCount: number, allowance: number | null): boolean`
  - `newInviteToken(): string` (24 random bytes, base64url)
  - `expiryFrom(created: Date): Date`

- [ ] **Step 1: Write the failing tests** in `src/lib/invites.test.ts`

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { inviteStatus, inviteAllowance, canCreateInvite, newInviteToken, expiryFrom, DEFAULT_INVITE_SETTINGS as D } from "./invites.ts";

const now = new Date("2026-12-03T12:00:00Z");
const future = "2026-12-20T00:00:00Z";
const past = "2026-12-01T00:00:00Z";

test("inviteStatus", () => {
  assert.equal(inviteStatus({ expires_at: future, used_at: null, revoked_at: null }, now), "open");
  assert.equal(inviteStatus({ expires_at: past, used_at: null, revoked_at: null }, now), "expired");
  assert.equal(inviteStatus({ expires_at: future, used_at: past, revoked_at: null }, now), "used");
  assert.equal(inviteStatus({ expires_at: future, used_at: null, revoked_at: past }, now), "revoked");
  assert.equal(inviteStatus({ expires_at: past, used_at: past, revoked_at: past }, now), "used");
});

test("allowance by role and override", () => {
  assert.equal(inviteAllowance("user", null, D), 10);
  assert.equal(inviteAllowance("admin", null, D), 10);
  assert.equal(inviteAllowance("superadmin", null, D), null);
  assert.equal(inviteAllowance("superadmin", 3, D), null);
  assert.equal(inviteAllowance("user", 25, D), 25);
  assert.equal(inviteAllowance("admin", 0, D), 0);
});

test("canCreateInvite", () => {
  assert.equal(canCreateInvite(9, 10), true);
  assert.equal(canCreateInvite(10, 10), false);
  assert.equal(canCreateInvite(500, null), true);
});

test("tokens and expiry", () => {
  const a = newInviteToken();
  assert.match(a, /^[A-Za-z0-9_-]{32}$/);
  assert.notEqual(a, newInviteToken());
  assert.equal(expiryFrom(new Date("2026-12-03T00:00:00Z")).toISOString(), "2027-01-02T00:00:00.000Z");
});
```

- [ ] **Step 2: Run and see it fail**

Run: `npm test`
Expected: FAIL, cannot find module `./invites.ts`.

- [ ] **Step 3: Implement `src/lib/invites.ts`** with the signatures above.

- [ ] **Step 4: Run and see it pass**

Run: `npm test`
Expected: all tests pass.

- [ ] **Step 5: Commit**

```bash
git add src/lib/invites.ts src/lib/invites.test.ts
git commit -m "Add invite rules"
```

### Task 3: Roles in the database, auth and suspension

**Files:**
- Modify: `src/lib/db.ts` (SCHEMA), `src/lib/auth.ts`, `src/lib/actions.ts` (`register`, `login`, `fileCorrection` and callers), `src/lib/google.ts` (`upsertGoogleUser` insert), `src/app/layout.tsx`, `src/app/churches/[id]/page.tsx`, `src/app/churches/[id]/correct/page.tsx`, `src/app/schedules/[id]/correct/page.tsx`, `src/app/login/page.tsx`
- Create: `src/lib/settings.ts`

**Interfaces:**
- Consumes: `Role`, `isStaff` (Task 1); `InviteSettings`, `DEFAULT_INVITE_SETTINGS` (Task 2)
- Produces:
  - `User` in `src/lib/auth.ts` gains `role: Role` and **drops `is_admin`**; every former `user.is_admin` check becomes `isStaff(user.role)`.
  - `requireAdmin(): Promise<User>` (admin or superadmin; existing name kept), new `requireSuperadmin(): Promise<User>` (else redirect `/admin`).
  - `getSettings(): Promise<InviteSettings>` and `setSetting(key: keyof InviteSettings, value: number): Promise<void>` in `src/lib/settings.ts` (`server-only`; missing keys fall back to `DEFAULT_INVITE_SETTINGS`).

- [ ] **Step 1: Extend the SCHEMA** in `src/lib/db.ts`, appended after the `users` table:

```sql
ALTER TABLE users ADD COLUMN IF NOT EXISTS role TEXT NOT NULL DEFAULT 'user'
  CHECK (role IN ('superadmin','admin','user'));
ALTER TABLE users ADD COLUMN IF NOT EXISTS suspended_at TIMESTAMPTZ;
ALTER TABLE users ADD COLUMN IF NOT EXISTS invite_limit INTEGER;
ALTER TABLE users ADD COLUMN IF NOT EXISTS invited_by INTEGER REFERENCES users(id) ON DELETE SET NULL;
-- Pre-roles admins become superadmins. Safe to re-run: every role change keeps is_admin = (role <> 'user').
UPDATE users SET role = 'superadmin' WHERE is_admin AND role = 'user';
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
```

The `is_admin` column stays, kept in sync on every role write, so the migration line never re-promotes anyone.

- [ ] **Step 2: Update `src/lib/auth.ts`.**
  - `getCurrentUser` selects `u.role` and adds `AND u.suspended_at IS NULL`, so a suspended member's sessions stop working immediately.
  - Add `requireSuperadmin`, and change `requireAdmin` to use `isStaff`.

- [ ] **Step 3: Replace every `is_admin` read** with `isStaff(user.role)`. Use `grep -rn is_admin src` to find them; the only remaining matches should be SQL writes. The first-account rule in `register` and `upsertGoogleUser` inserts `role = 'superadmin', is_admin = TRUE` when the users table is empty.

- [ ] **Step 4: Refuse suspended members at login.**
  - `login` returns `{ error: "This account is suspended. Contact an admin if you think this is a mistake." }` when `suspended_at` is set.
  - The Google callback redirects to `/login?error=suspended` in the same case.
  - `src/app/login/page.tsx` shows that same sentence for `error=suspended`.

- [ ] **Step 5: Create `src/lib/settings.ts`** with `getSettings` and `setSetting`. Values are stored as text and parsed with `Number`; anything not a non-negative integer falls back to the default.

- [ ] **Step 6: Verify the build**

Run: `npx tsc --noEmit && npm run lint && npm test`
Expected: no errors, tests pass.

- [ ] **Step 7: Manual check on a local database**

```bash
createdb mizpah_dev
DATABASE_URL=postgres://localhost/mizpah_dev npm run dev
```

Expected results:
- Register at `/register`. The first account is still allowed without an invite in an empty database, and `psql mizpah_dev -c "select username, role, is_admin from users"` shows `superadmin | t`.
- The **Review** link appears in the header.
- `psql mizpah_dev -c "update users set suspended_at = now()"`, then reload: you are logged out. Logging in shows the suspended message.
- Clear `suspended_at` again before the next task.

- [ ] **Step 8: Commit**

```bash
git add -A src/lib src/app
git commit -m "Add superadmin/admin/user roles and suspension"
```

### Task 4: Members create and manage invite links

**Files:**
- Modify: `src/lib/db.ts` (SCHEMA), `src/lib/actions.ts`, `src/app/layout.tsx` (an "Invite" link in `AccountExtras`)
- Create: `src/lib/members.ts`, `src/app/invite/page.tsx`, `src/components/InviteList.tsx`

**Interfaces:**
- Consumes: `newInviteToken`, `expiryFrom`, `inviteStatus`, `inviteAllowance`, `canCreateInvite` (Task 2); `getSettings` (Task 3)
- Produces:
  - `invites` table.
  - In `src/lib/members.ts` (`server-only`): `getMyInvites(userId: number): Promise<Invite[]>`, `countOpenInvites(userId: number): Promise<number>`, `getInviteByToken(token: string): Promise<(Invite & { inviter_name: string }) | undefined>`.
  - `type Invite = { id: number; token: string; label: string; created_at: string; expires_at: string; used_at: string | null; revoked_at: string | null; used_by_name: string | null }`.
  - Server Actions in `src/lib/actions.ts`: `createInvite(_: FormState, fd: FormData): Promise<FormState>` (field `label`, max 60 chars) and `revokeInvite(fd: FormData): Promise<void>` (field `id`; only the creator, only while open).

- [ ] **Step 1: Add the table to SCHEMA**

```sql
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
```

- [ ] **Step 2: Implement the data functions and the two actions.**
  - `createInvite` computes the allowance from the user's role, their `invite_limit` and `getSettings()`.
  - When the user is at their limit it returns `{ error: "You've used all your open invites. Wait for one to be used or expire, or revoke one." }`.

- [ ] **Step 3: Build `/invite`** (`requireUser("/invite")`, metadata `robots` noindex). It shows:
  - Heading "Invite a buddy", and the user's own line "N of M open invites" (or "Unlimited invites").
  - A create form: label input, hint "Just a name so you remember who it's for. Don't type phone numbers."
  - The list, newest first. Each item has its label, status (Open, until <date> / Used by <name> / Expired / Revoked), and for open links:
    - **Copy link**: a client component using `navigator.clipboard`, copying `${siteOrigin()}/join/${token}` (existing `siteOrigin` in `src/lib/site.ts`).
    - **Share on WhatsApp**: `https://wa.me/?text=` + encoded "Join me on Mizpah, a place of prayer for Catholic buddies: <link>".
    - **Revoke**.
  - Add an "Invite" link to `AccountExtras` in the layout, for every logged-in member.

- [ ] **Step 4: Verify**

Run: `npx tsc --noEmit && npm run lint`
Expected: no errors.

Manual check (local DB):
- Create 10 invites as a `user`-role account; the 11th shows the limit error.
- Revoke one; you can create another.
- Superadmin: no limit and the "Unlimited invites" text.

- [ ] **Step 5: Commit**

```bash
git add -A src
git commit -m "Let members create, share and revoke invite links"
```

### Task 5: Joining requires an invite (password and Google)

**Files:**
- Modify: `src/lib/actions.ts` (`register`), `src/lib/google.ts` (`Flow`, `upsertGoogleUser`), `src/app/auth/google/route.ts`, `src/app/auth/google/callback/route.ts`, `src/app/register/page.tsx`, `src/app/login/page.tsx`, `src/components/AuthForms.tsx` (`RegisterForm` takes `invite: string`), `src/components/GoogleButton.tsx` (optional `invite` prop)
- Create: `src/app/join/[token]/page.tsx`, `src/components/InviteOnly.tsx`

**Interfaces:**
- Consumes: `getInviteByToken` (Task 4), `inviteStatus` (Task 2)
- Produces:
  - `Flow` gains `invite: string` (empty when none).
  - `upsertGoogleUser(p: GoogleProfile, invite: string): Promise<number>` throws `new InviteRequiredError()` (exported class) when creating a new account without a valid open invite.
  - `<InviteOnly />` shows the exact invite-only copy plus "Already a member? Log in" linking to `/login`.

- [ ] **Step 1: Add `/join/[token]`** (noindex).
  - Valid open invite: heading "<inviter name> invited you to Mizpah", the tagline, `GoogleButton` with `invite`, and `RegisterForm` with `invite`.
  - Missing, used, expired or revoked invite: `<InviteOnly />`.
  - A logged-in visitor is redirected to `/`.

- [ ] **Step 2: Gate `/register`.** With no members yet (empty users table), show the existing form so the first superadmin can be created. Otherwise render `<InviteOnly />` and no form.

- [ ] **Step 3: `register` action** reads hidden field `invite`. In one `tx`:
  - if the users table is empty, create the superadmin as before;
  - otherwise `SELECT … FROM invites WHERE token = $1 FOR UPDATE`; if `inviteStatus` is not `open`, return `{ error: "Mizpah is invite-only for now. Ask a Catholic friend for an invite." }`;
  - insert the user with `invited_by = invite.created_by`;
  - set `used_by` and `used_at` on the invite.

- [ ] **Step 4: Google path.**
  - `/auth/google` copies the `invite` query param into `Flow`.
  - `upsertGoogleUser` keeps both existing-account paths (by `google_sub`, and by email) unchanged and invite-free.
  - Only the "create new user" branch requires the invite, applying the same locked check and `used_by` update as Step 3 inside its existing `tx`.
  - The callback catches `InviteRequiredError` and redirects to `/login?error=invite`. `/login` shows `<InviteOnly />` copy for `error=invite`.

- [ ] **Step 5: Change the login page's "New here? Create an account"** line to "New here? Mizpah is invite-only. Ask a Catholic friend for an invite link."

- [ ] **Step 6: Verify**

Run: `npx tsc --noEmit && npm run lint && npm test`
Expected: no errors.

Manual checks (local DB, with users already present):
- `/register` shows the invite-only message and no form.
- An open invite link registers successfully. Reusing the same link shows the invite-only message. `psql` shows `invited_by` set and the invite's `used_at` set.
- Expired link: `update invites set expires_at = now() - interval '1 day'`, then open it; you see the invite-only message.
- **Same link, two browsers:** fill the form on `/join/<token>` in two browser profiles and submit both quickly. Exactly one account is created.
- **Existing member, Google, no invite** (when `GOOGLE_CLIENT_ID` is set locally; otherwise do this check on a preview deploy): log in with Google from `/login`. It succeeds. A Google account with an unknown email and no invite lands on `/login?error=invite`.

- [ ] **Step 7: Commit**

```bash
git add -A src
git commit -m "Require an invite to join, for password and Google sign-up"
```

### Task 6: Members-only community, private points

**Files:**
- Modify: `src/app/u/[username]/page.tsx`, `src/app/page.tsx` (feed card footer), `src/app/churches/[id]/page.tsx` ("Added by"), `src/components/NavTabs.tsx`, `src/app/contributors/page.tsx` (replace body with a redirect), `src/lib/data.ts` (remove `getLeaderboard`)
- Create: `src/components/MembersOnly.tsx`, `src/app/community/page.tsx`

**Interfaces:**
- Consumes: `getCurrentUser` (Task 3)
- Produces:
  - `<MembersOnly />` shows the exact members-only copy, a **Log in** button to `/login?next=<current path>` (prop `next: string`), and the invite-only line.
  - `/community` route.

- [ ] **Step 1: `MembersOnly` component and `/community` page** (noindex).
  - Visitors see `<MembersOnly next="/community" />`.
  - Members see a welcome:
    - "Welcome to the Mizpah community."
    - "The Church's reflection *Towards Full Presence* (2023) invites us to be loving neighbours online, like the Good Samaritan. Here we share how we met Jesus, and He stays at the centre."
    - "The wall of posts is coming soon."
    - Links to **Invite a buddy** (`/invite`) and **Your profile**.

- [ ] **Step 2: Rewire navigation.**
  - In `NavTabs`, change the Community tab's `href` to `/community` and its match rule to `/community`, `/u/`, `/invite`.
  - `src/app/contributors/page.tsx` becomes `redirect("/community")`.
  - Delete `getLeaderboard`.

- [ ] **Step 3: `/u/[username]`.**
  - Visitors get `<MembersOnly next={path} />`, with metadata title "Profile" and no name, plus noindex for everyone.
  - Members viewing **someone else** see name, @username, parish, bio, "Joined …", and a "Churches they've helped with" list (church links and descriptions, **no points, no counts, no `+N`**).
  - Only **the owner** sees the points line, the `+N` per contribution, and "Your corrections".
  - A suspended member's profile returns `notFound()` to everyone except admins (`getUserByUsername` also selects `suspended_at`).

- [ ] **Step 4: Hide names from visitors.**
  - Home feed: the footer with initials, name and link renders only for logged-in users. Visitors see just the `ago(...)` text.
  - Church page: "Added by @…" renders only for logged-in users.

- [ ] **Step 5: Verify**

Run: `npx tsc --noEmit && npm run lint`
Expected: no errors.

Manual checks in a private window, logged out:
- `/`, `/churches/<id>`, `/dioceses` show no person's name.
- `/u/<name>`, `/community` show the members-only panel.
- `/contributors` lands on `/community`.
- `curl -s localhost:3000/u/<name> | grep -o 'noindex'` prints `noindex`.

Logged in as another member: a profile shows no number anywhere. Logged in as the owner: points are visible.

- [ ] **Step 6: Commit**

```bash
git add -A src
git commit -m "Make the community members-only and points private"
```

### Task 7: Admin screens for members and settings

**Files:**
- Modify: `src/app/admin/page.tsx` (add sub-navigation), `src/lib/actions.ts`, `src/lib/members.ts`
- Create: `src/app/admin/members/page.tsx`, `src/app/admin/settings/page.tsx`, `src/components/AdminNav.tsx`

**Interfaces:**
- Consumes: `canSuspend`, `canChangeRole`, `canSetInviteLimit`, `canEditSettings`, `isRole` (Task 1); `getSettings`, `setSetting` (Task 3); `requireAdmin`, `requireSuperadmin` (Task 3)
- Produces:
  - In `src/lib/members.ts`: `listMembers(q: string): Promise<MemberRow[]>`, where `MemberRow = { id; username; name; role: Role; suspended_at: string | null; invite_limit: number | null; invited_by_username: string | null; created_at }`; `countSuperadmins(): Promise<number>`.
  - Server Actions:
    - `setSuspended(fd: FormData)` (fields `id`, `suspend` = "1"/"0"; requireAdmin + `canSuspend`; suspending also deletes the target's sessions).
    - `changeRole(fd: FormData)` (fields `id`, `role`; requireSuperadmin + `canChangeRole`; writes `role` and `is_admin = (role <> 'user')` together).
    - `setInviteLimit(fd: FormData)` (fields `id`, `limit`, empty = role default; requireSuperadmin).
    - `saveSettings(_: FormState, fd: FormData): Promise<FormState>` (fields `invite_limit_user`, `invite_limit_admin`, integers 0–1000; requireSuperadmin).

  Each action re-checks the rule on the server with fresh rows from the database and silently does nothing when the rule refuses.

- [ ] **Step 1: `AdminNav`** with links Corrections (`/admin`), Members (`/admin/members`) and Settings (`/admin/settings`, shown only to superadmins). Render it at the top of all three admin pages.

- [ ] **Step 2: `/admin/members`** (requireAdmin).
  - A search box (name or username) and a list showing name, @username, role, "Invited by @…", joined date, and a Suspended tag.
  - Controls appear only where the rule allows: Suspend/Unsuspend (`canSuspend`); role select (`canChangeRole`, superadmin only); invite-limit input (superadmin only).
  - No email is shown.

- [ ] **Step 3: `/admin/settings`** (requireSuperadmin). A form with "Invites for members" and "Invites for admins", saved with `saveSettings`.

- [ ] **Step 4: Verify**

Run: `npx tsc --noEmit && npm run lint && npm test`
Expected: no errors.

Manual checks (local DB with a superadmin, an admin and a user):
- Admin sees no Settings link. Opening `/admin/settings` redirects to `/admin`.
- Admin can suspend the user but has no control for the superadmin.
- Use the browser devtools to resubmit the suspend form with the superadmin's id; `psql` shows nothing changed.
- With only one superadmin, demoting yourself does nothing. Promote a second superadmin, then demoting yourself works.
- Changing "Invites for members" to 2 limits a user to 2 open invites.

- [ ] **Step 5: Commit**

```bash
git add -A src
git commit -m "Add admin member management and invite settings"
```

### Task 8: About page, footer and README

**Files:**
- Create: `src/app/about/page.tsx`
- Modify: `src/app/layout.tsx` (footer), `README.md`

**Interfaces:** none.

- [ ] **Step 1: `/about`** (public, indexable).
  - Heading "About Mizpah", then the tagline.
  - Section "What the name means":
    - Mizpah is Hebrew for "watchtower".
    - **A place of prayer**: "…they came to Mizpah, opposite Jerusalem, because Israel formerly had a place of prayer in Mizpah." (1 Maccabees 3:46), and Samuel gathering Israel at Mizpah to pray (1 Samuel 7:5–6).
    - **Where God stands between us**: "The LORD watch between you and me, when we are absent one from the other." (Genesis 31:49, RSV-CE), with one honest line: "Laban said it to Jacob as they made a covenant, with God as watchman and witness between them. Here, God stands at the centre, between every buddy, wherever they are."
  - Closing line "We are projecting only one: Jesus."
  - The exact disclaimer, in its own paragraph.

- [ ] **Step 2: Footer.** Add links "About" (`/about`) and the disclaimer sentence to the footer in `layout.tsx`. Keep the two existing lines.

- [ ] **Step 3: README.** Update the Features section:
  - invite-only joining;
  - three roles (and that the first account becomes the superadmin);
  - members-only community, private points;
  - `npm test`;
  - the local-database tip from Global Constraints.

- [ ] **Step 4: Full verification**

Run: `npm test && npx tsc --noEmit && npm run lint && npm run build`
Expected: all pass. The build lists `/about`, `/community`, `/invite`, `/join/[token]`, `/admin/members`, `/admin/settings`.

- [ ] **Step 5: Commit**

```bash
git add -A src README.md
git commit -m "Add About page with the meaning of Mizpah and the disclaimer"
```

Deploying (`vercel --prod --yes`) is a separate step the owner approves. On first production request, the schema migration promotes the current admin to superadmin.
