import Link from "next/link";
import { getLeaderboard } from "@/lib/data";

export const metadata = { title: "Contributors" };

export default async function ContributorsPage() {
  const rows = await getLeaderboard(100);
  return (
    <div className="max-w-3xl space-y-6">
      <h1 className="h-display text-[clamp(34px,5vw,48px)]">Contributors</h1>
      <p className="max-w-xl text-ink-soft">
        The people keeping these times accurate. Adding a church earns 10 points, each time 5, and each approved correction 5.
      </p>
      {rows.length === 0 ? (
        <p className="card p-5 text-ink-soft">
          No one yet. <Link href="/churches/new" className="link">Add your parish</Link> and you&apos;ll be first.
        </p>
      ) : (
        <ol className="flex flex-col gap-2.5">
          {rows.map((r, i) => (
            <li key={r.username} className="card grid grid-cols-[2.75rem_minmax(0,1fr)_auto] items-center gap-3 px-4 py-3">
              <span className={`time flex h-10 w-10 items-center justify-center rounded-full font-display text-lg font-extrabold ${i < 3 ? "bg-primary text-on-primary" : "bg-primary-soft text-primary"}`}>{i + 1}</span>
              <span className="min-w-0">
                <Link href={`/u/${r.username}`} className="font-extrabold hover:underline">{r.name}</Link>
                <span className="block truncate text-sm text-ink-soft">{r.parish || `@${r.username}`}</span>
              </span>
              <span className="time text-right">
                <span className="font-display text-2xl font-extrabold text-primary">{r.points}</span>
                <span className="block text-sm text-ink-soft">{r.total} {r.total === 1 ? "contribution" : "contributions"}</span>
              </span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
