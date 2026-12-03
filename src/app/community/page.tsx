import type { Metadata } from "next";
import Link from "next/link";
import { MembersOnly } from "@/components/MembersOnly";
import { getCurrentUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Community", robots: { index: false, follow: false } };

export default async function CommunityPage() {
  const user = await getCurrentUser();
  if (!user) return <MembersOnly next="/community" />;
  return (
    <div className="sheet max-w-xl space-y-5 p-6 sm:p-8">
      <h1 className="h-display text-[clamp(34px,5vw,48px)]">Welcome to the Mizpah community.</h1>
      <p>
        The Church&apos;s reflection <em>Towards Full Presence</em> (2023) invites us to be loving neighbours online, like
        the Good Samaritan. Here we share how we met Jesus, and He stays at the centre.
      </p>
      <p className="text-ink-soft">The wall of posts is coming soon.</p>
      <div className="flex flex-wrap gap-3">
        <Link href="/invite" className="btn">Invite a buddy</Link>
        <Link href={`/u/${user.username}`} className="btn-quiet">Your profile</Link>
      </div>
    </div>
  );
}
