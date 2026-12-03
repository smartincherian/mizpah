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
  assert.equal(canSuspend(ad, us, 2), true);
  assert.equal(canSuspend(ad, ad2, 2), false);
  assert.equal(canSuspend(ad, su, 2), false);
  assert.equal(canSuspend(us, us, 2), false);
  assert.equal(canSuspend(su, ad, 2), true);
  assert.equal(canSuspend(su, su2, 2), true);
  assert.equal(canSuspend(su, su, 2), false);
});

test("the last active superadmin cannot be suspended", () => {
  assert.equal(canSuspend(su, su2, 1), false);
  assert.equal(canSuspend(su, su2, 2), true);
  assert.equal(canSuspend(su, ad, 1), true);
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
