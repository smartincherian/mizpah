import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { MembersOnly } from "@/components/MembersOnly";
import { getCurrentUser } from "@/lib/auth";
import { isStaff } from "@/lib/roles";
import { getCorrectionsByUser, getUserByUsername, getUserContributions, getUserStats } from "@/lib/data";
import { getLocale } from "@/lib/locale";
import { countAddedMe, getFeed, getMyBuddies, isBuddy } from "@/lib/posts";
import { BuddyButton } from "@/components/BuddyButton";
import { PostCard } from "@/components/PostCard";

export const metadata: Metadata = { title: "Profile", robots: { index: false, follow: false } };

const KIND_WORD: Record<string, string> = {
  church_added: "Church",
  schedule_added: "Times",
  correction_approved: "Correction",
};

function plural(n: number, one: string, many = `${one}s`) {
  return `${n} ${n === 1 ? one : many}`;
}

export default async function ProfilePage({ params }: PageProps<"/u/[username]">) {
  const { username } = await params;
  const me = await getCurrentUser();
  if (!me) return <MembersOnly next={`/u/${username}`} />;
  const profile = await getUserByUsername(username);
  if (!profile || (profile.suspended_at && !isStaff(me.role))) notFound();
  const isMe = me.id === profile.id;
  const [stats, contributions, locale] = await Promise.all([
    isMe ? getUserStats(profile.id) : Promise.resolve({ points: 0, total: 0, churches: 0, schedules: 0, corrections: 0 }),
    getUserContributions(profile.id),
    getLocale(),
  ]);
  const [myCorrections, feed, added, addedMe, myBuddies] = await Promise.all([
    isMe ? getCorrectionsByUser(profile.id) : Promise.resolve([]),
    getFeed(me.id, { authorId: profile.id }),
    isMe ? Promise.resolve(false) : isBuddy(me.id, profile.id),
    isMe ? countAddedMe(me.id) : Promise.resolve(0),
    isMe ? getMyBuddies(me.id) : Promise.resolve([]),
  ]);
  // Others see only which churches this member helped with and what they did (descriptions): no numbers or points.
  const helped = [...new Map(contributions.filter((c) => c.church_id).map((c) => [c.church_id, c])).values()];
  const date = (iso: string, opts: Intl.DateTimeFormatOptions) => new Date(iso).toLocaleDateString(locale, opts);

  const parts = [
    stats.churches && plural(stats.churches, "church", "churches"),
    stats.schedules && plural(stats.schedules, "set of times", "sets of times"),
    stats.corrections && plural(stats.corrections, "approved correction"),
  ].filter(Boolean);

  return (
    <div className="max-w-3xl space-y-8">
      <header className="sheet space-y-3 p-5 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="h-display text-[clamp(32px,5vw,52px)]">{profile.name}</h1>
            <p className="mt-1 text-ink-soft">
              @{profile.username}
              {profile.parish && <>, parishioner at {profile.parish}</>}
            </p>
          </div>
          {isMe ? (
            <Link href="/me" className="btn-quiet">Edit profile</Link>
          ) : (
            !profile.suspended_at && <BuddyButton id={profile.id} username={profile.username} added={added} />
          )}
        </div>
        {profile.bio && <p className="max-w-prose whitespace-pre-line">{profile.bio}</p>}
        {isMe ? (
          <p className="text-lg">
            <span className="time font-display text-3xl font-extrabold" style={{ color: "var(--color-primary)" }}>{stats.points}</span>{" "}
            points
            {parts.length > 0 ? <> from {parts.join(", ").replace(/, ([^,]*)$/, " and $1")}.</> : "."}{" "}
            <span className="text-ink-soft">Joined {date(profile.created_at, { month: "long", year: "numeric" })}.</span>
          </p>
        ) : (
          <p className="text-ink-soft">Joined {date(profile.created_at, { month: "long", year: "numeric" })}.</p>
        )}
      </header>

      {isMe && (
        <section className="card space-y-2 p-5">
          <p>
            <strong>{addedMe === 1 ? "1 person has" : `${addedMe} people have`}</strong> added you as a buddy.{" "}
            <span className="hint">Only you can see this.</span>
          </p>
          {myBuddies.length > 0 ? (
            <p className="text-ink-soft">
              Your buddies:{" "}
              {myBuddies.map((b, i) => (
                <span key={b.username}>
                  {i > 0 && ", "}
                  <Link href={`/u/${b.username}`} className="link">{b.name}</Link>
                </span>
              ))}
            </p>
          ) : (
            <p className="text-ink-soft">You haven&apos;t added any buddies yet. Tap “Add as buddy” on someone&apos;s profile to see their posts in My buddies.</p>
          )}
        </section>
      )}

      <section className="space-y-3">
        <h2 className="h-section">Posts</h2>
        {feed.posts.length === 0 ? (
          <p className="card p-5 text-ink-soft">
            {isMe ? <>No posts yet. <Link href="/community" className="link">Share how you met Jesus</Link>.</> : "No posts yet."}
          </p>
        ) : (
          <div className="space-y-4">
            {feed.posts.map((p) => <PostCard key={p.id} post={p} locale={locale} />)}
          </div>
        )}
      </section>

      {isMe ? (
        <section className="space-y-3">
          <h2 className="h-section">Contributions</h2>
        {contributions.length === 0 ? (
          <p className="card p-5 text-ink-soft">
            {isMe ? (
              <>Nothing yet. <Link href="/churches/new" className="link">Add your parish</Link> to get started.</>
            ) : (
              "Nothing yet."
            )}
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {contributions.map((c) => (
              <li key={c.id} className="card grid grid-cols-[6.5rem_minmax(0,1fr)_auto] items-baseline gap-3 px-4 py-3">
                <span className="eyebrow text-primary">{KIND_WORD[c.kind]}</span>
                <span>
                  {c.church_id ? <Link href={`/churches/${c.church_id}`} className="font-bold hover:underline">{c.description}</Link> : c.description}
                </span>
                <span className="time text-right text-sm text-ink-soft">
                  +{c.points}
                  <span className="hidden sm:inline">, {date(c.created_at, { day: "numeric", month: "short", year: "numeric" })}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
        </section>
      ) : (
        <section className="space-y-3">
          <h2 className="h-section">Churches they&apos;ve helped with</h2>
          {helped.length === 0 ? (
            <p className="card p-5 text-ink-soft">Nothing yet.</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {helped.map((c) => (
                <li key={c.id} className="card px-4 py-3">
                  <Link href={`/churches/${c.church_id}`} className="font-bold hover:underline">{c.church_name ?? c.description}</Link>
                  {c.church_name && c.description !== c.church_name && <span className="block text-sm text-ink-soft">{c.description}</span>}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {isMe && (
        <section className="space-y-3">
          <h2 className="h-section">Your corrections</h2>
          <p className="hint">Only you can see this list.</p>
          {myCorrections.length === 0 ? (
            <p className="card p-5 text-ink-soft">You haven&apos;t suggested any corrections yet.</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {myCorrections.map((c) => (
                <li key={c.id} className="card flex items-baseline justify-between gap-4 px-4 py-3">
                  <span>
                    {c.action === "delete" ? "Remove" : "Change"} a {c.target_type === "church" ? "church" : "time"}:{" "}
                    <span className="text-ink-soft">{c.reason}</span>
                    {c.review_note && <span className="block text-sm text-ink-soft">Reviewer: {c.review_note}</span>}
                  </span>
                  <span
                    className="shrink-0 text-sm font-semibold"
                    style={{ color: c.status === "approved" ? "var(--color-live)" : c.status === "rejected" ? "var(--color-danger)" : undefined }}
                  >
                    {c.status === "pending" ? "Waiting for review" : c.status === "approved" ? "Approved" : "Not approved"}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
