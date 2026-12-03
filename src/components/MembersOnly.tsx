import Link from "next/link";

/** Shown to logged-out visitors in place of anything about the community's members. */
export function MembersOnly({ next }: { next: string }) {
  return (
    <div className="sheet mx-auto max-w-md space-y-5 p-6 sm:p-8">
      <h1 className="h-display text-[clamp(32px,5vw,44px)]">Members only</h1>
      <p className="text-ink-soft">
        This is where Catholic buddies share how they met Jesus. Members only. Ask a friend for an invite.
      </p>
      <Link href={`/login?next=${encodeURIComponent(next)}`} className="btn">Log in</Link>
    </div>
  );
}
