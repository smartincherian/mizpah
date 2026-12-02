import Link from "next/link";
import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getCorrectionsByUser, getUserByUsername, getUserContributions, getUserStats } from "@/lib/data";
import { getLocale } from "@/lib/locale";

export async function generateMetadata({ params }: PageProps<"/u/[username]">) {
  const u = await getUserByUsername((await params).username);
  return { title: u ? `${u.name} (@${u.username})` : "Profile" };
}

const KIND_WORD: Record<string, string> = {
  church_added: "Church",
  schedule_added: "Times",
  correction_approved: "Correction",
};

function plural(n: number, one: string, many = `${one}s`) {
  return `${n} ${n === 1 ? one : many}`;
}

export default async function ProfilePage({ params }: PageProps<"/u/[username]">) {
  const profile = await getUserByUsername((await params).username);
  if (!profile) notFound();
  const [stats, contributions, me, locale] = await Promise.all([
    getUserStats(profile.id),
    getUserContributions(profile.id),
    getCurrentUser(),
    getLocale(),
  ]);
  const isMe = me?.id === profile.id;
  const myCorrections = isMe ? await getCorrectionsByUser(profile.id) : [];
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
          {isMe && <Link href="/me" className="btn-quiet">Edit profile</Link>}
        </div>
        {profile.bio && <p className="max-w-prose whitespace-pre-line">{profile.bio}</p>}
        <p className="text-lg">
          <span className="time font-display text-3xl font-extrabold" style={{ color: "var(--color-primary)" }}>{stats.points}</span>{" "}
          points
          {parts.length > 0 ? <> from {parts.join(", ").replace(/, ([^,]*)$/, " and $1")}.</> : "."}{" "}
          <span className="text-ink-soft">Joined {date(profile.created_at, { month: "long", year: "numeric" })}.</span>
        </p>
      </header>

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
