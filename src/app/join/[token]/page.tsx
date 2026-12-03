import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { RegisterForm } from "@/components/AuthForms";
import { GoogleButton } from "@/components/GoogleButton";
import { InviteOnly } from "@/components/InviteOnly";
import { getCurrentUser } from "@/lib/auth";
import { googleEnabled } from "@/lib/google";
import { inviteStatus } from "@/lib/invites";
import { getInviteByToken } from "@/lib/members";

export const metadata: Metadata = { title: "Join Mizpah", robots: { index: false, follow: false } };

export default async function JoinPage({ params }: PageProps<"/join/[token]">) {
  const { token } = await params;
  if (await getCurrentUser()) redirect("/");
  const invite = await getInviteByToken(token);
  if (!invite || inviteStatus(invite) !== "open") return <InviteOnly />;
  return (
    <div className="sheet mx-auto max-w-md space-y-5 p-6 sm:p-8">
      <h1 className="h-display text-[clamp(32px,5vw,44px)]">{invite.inviter_name} invited you to Mizpah</h1>
      <p className="text-ink-soft">A place of prayer for Catholic buddies.</p>
      {googleEnabled() && <GoogleButton next="/" invite={token} />}
      <RegisterForm next="/" invite={token} />
    </div>
  );
}
