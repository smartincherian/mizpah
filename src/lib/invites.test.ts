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
