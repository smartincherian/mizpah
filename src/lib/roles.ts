export type Role = "superadmin" | "admin" | "user";

export const ROLES: readonly Role[] = ["superadmin", "admin", "user"];

type Actor = { id: number; role: Role };

export function isRole(v: unknown): v is Role {
  return typeof v === "string" && (ROLES as readonly string[]).includes(v);
}

export function isStaff(role: Role): boolean {
  return role === "admin" || role === "superadmin";
}

/**
 * activeSuperadminCount: superadmins who are not suspended. Suspending a superadmin is refused
 * when they are the last active one. Pass Infinity when unsuspending (the guard does not apply).
 */
export function canSuspend(actor: Actor, target: Actor, activeSuperadminCount: number): boolean {
  if (actor.id === target.id) return false;
  if (target.role === "superadmin" && activeSuperadminCount <= 1) return false;
  if (actor.role === "superadmin") return true;
  if (actor.role === "admin") return target.role === "user";
  return false;
}

export function canChangeRole(
  actor: Actor,
  target: Actor,
  to: Role,
  superadminCount: number,
): boolean {
  if (actor.role !== "superadmin") return false;
  if (to === target.role) return false;
  if (target.role === "superadmin" && superadminCount <= 1) return false;
  return true;
}

export function canSetInviteLimit(actorRole: Role): boolean {
  return actorRole === "superadmin";
}

export function canEditSettings(actorRole: Role): boolean {
  return actorRole === "superadmin";
}
