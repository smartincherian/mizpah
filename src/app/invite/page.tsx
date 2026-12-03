import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { inviteAllowance, inviteStatus } from "@/lib/invites";
import { countOpenInvites, getMyInvites } from "@/lib/members";
import { siteOrigin } from "@/lib/site";
import { db } from "@/lib/db";
import { revokeInvite } from "@/lib/actions";
import { CopyLinkButton, CreateInviteForm } from "@/components/InviteList";

export const metadata: Metadata = { title: "Invite a buddy", robots: { index: false, follow: false } };

const fmt = (d: string) =>
  new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

export default async function InvitePage() {
  const user = await requireUser("/invite");
  const [settings, invites, open, origin, row] = await Promise.all([
    getSettings(),
    getMyInvites(user.id),
    countOpenInvites(user.id),
    siteOrigin(),
    db.one<{ invite_limit: number | null }>("SELECT invite_limit FROM users WHERE id = $1", [user.id]),
  ]);
  const allowance = inviteAllowance(user.role, row?.invite_limit ?? null, settings);

  return (
    <div className="sheet max-w-xl space-y-6 p-6 sm:p-8">
      <h1 className="h-display text-[clamp(34px,5vw,48px)]">Invite a buddy</h1>
      <p className="font-bold text-ink-soft">
        {allowance === null ? "Unlimited invites" : `${open} of ${allowance} open invites`}
      </p>
      <CreateInviteForm />
      <ul className="space-y-3">
        {invites.map((inv) => {
          const status = inviteStatus(inv);
          const link = `${origin}/join/${inv.token}`;
          const wa = `https://wa.me/?text=${encodeURIComponent(`Join me on Mizpah, a place of prayer for Catholic buddies: ${link}`)}`;
          return (
            <li key={inv.id} className="card space-y-2 p-4">
              <p className="font-bold">{inv.label || "Unnamed invite"}</p>
              <p className="text-ink-soft">
                {status === "open" && `Open, until ${fmt(inv.expires_at)}`}
                {status === "used" && `Used by ${inv.used_by_name ?? "a new member"}`}
                {status === "expired" && "Expired"}
                {status === "revoked" && "Revoked"}
              </p>
              {status === "open" && (
                <div className="flex flex-wrap items-center gap-2">
                  <CopyLinkButton link={link} />
                  <a href={wa} target="_blank" rel="noreferrer" className="btn-quiet btn-sm">
                    Share on WhatsApp
                  </a>
                  <form action={revokeInvite}>
                    <input type="hidden" name="id" value={inv.id} />
                    <button className="btn-quiet btn-sm">Revoke</button>
                  </form>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
