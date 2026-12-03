import AdminNav from "@/components/AdminNav";
import { changeRole, setInviteLimit, setSuspended } from "@/lib/actions";
import { requireAdmin } from "@/lib/auth";
import { countSuperadmins, listMembers } from "@/lib/members";
import { ROLES, canChangeRole, canSetInviteLimit, canSuspend } from "@/lib/roles";

export const metadata = { title: "Members" };

export default async function AdminMembersPage({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  const me = await requireAdmin();
  const { q: rawQ } = await searchParams;
  const q = (Array.isArray(rawQ) ? rawQ[0] : rawQ) ?? "";
  const members = await listMembers(q);
  const superCount = me.role === "superadmin" ? await countSuperadmins() : 0;

  return (
    <div className="max-w-4xl space-y-6">
      <AdminNav role={me.role} current="members" />
      <h1 className="h-display text-[clamp(34px,5vw,48px)]">Members</h1>
      <form className="flex gap-2" role="search">
        <input name="q" defaultValue={q} placeholder="Search by name or username" aria-label="Search members" className="input min-w-0 flex-1" />
        <button className="btn">Search</button>
      </form>
      {members.length === 0 && <p className="card p-5 text-ink-soft">No members found.</p>}
      <ul className="space-y-3">
        {members.map((m) => {
          const suspendable = canSuspend(me, m, m.suspended_at ? Infinity : superCount);
          const limitable = canSetInviteLimit(me.role) && m.role !== "superadmin";
          // Only drives which controls show; the action re-checks with fresh rows.
          const roleChangeable = canChangeRole(me, m, m.role === "user" ? "admin" : "user", superCount);
          return (
            <li key={m.id} className="sheet space-y-3 p-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <span className="font-display text-lg font-bold">{m.name}</span>{" "}
                  <span className="text-ink-soft">@{m.username}</span>
                  {m.suspended_at && <span className="ml-2 rounded-full bg-[#fdf0f0] px-2 py-0.5 text-sm font-bold text-danger">Suspended</span>}
                </div>
                <span className="text-sm font-bold capitalize">{m.role}</span>
              </div>
              <p className="text-sm text-ink-soft">
                {m.invited_by_username ? `Invited by @${m.invited_by_username}` : "Founding member"}
                {" · Joined "}
                {new Date(m.created_at).toLocaleDateString()}
                {m.invite_limit !== null && ` · Invite limit ${m.invite_limit}`}
              </p>
              {(suspendable || roleChangeable || limitable) && (
                <div className="flex flex-wrap items-end gap-3">
                  {suspendable && (
                    <form action={setSuspended}>
                      <input type="hidden" name="id" value={m.id} />
                      <input type="hidden" name="suspend" value={m.suspended_at ? "0" : "1"} />
                      <button className="btn-quiet btn-sm">{m.suspended_at ? "Unsuspend" : "Suspend"}</button>
                    </form>
                  )}
                  {roleChangeable && (
                    <form action={changeRole} className="flex items-center gap-2">
                      <input type="hidden" name="id" value={m.id} />
                      <select name="role" defaultValue={m.role} aria-label={`Role for @${m.username}`} className="input">
                        {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
                      </select>
                      <button className="btn-quiet btn-sm">Set role</button>
                    </form>
                  )}
                  {limitable && (
                    <form action={setInviteLimit} className="flex items-center gap-2">
                      <input type="hidden" name="id" value={m.id} />
                      <input name="limit" type="number" min={0} max={1000} step={1} defaultValue={m.invite_limit ?? ""}
                        placeholder="Role default" aria-label={`Invite limit for @${m.username}`} className="input w-32" />
                      <button className="btn-quiet btn-sm">Set limit</button>
                    </form>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
