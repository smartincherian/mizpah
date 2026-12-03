import Link from "next/link";
import { INVITE_ONLY_MESSAGE } from "@/lib/members";

export function InviteOnly() {
  return (
    <div className="sheet mx-auto max-w-md space-y-5 p-6 sm:p-8">
      <h1 className="h-display text-[clamp(32px,5vw,44px)]">Invite only</h1>
      <p className="text-ink-soft">{INVITE_ONLY_MESSAGE}</p>
      <p className="text-ink-soft">
        Already a member?{" "}
        <Link className="link" href="/login">Log in</Link>
      </p>
    </div>
  );
}
