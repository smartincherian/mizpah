import Link from "next/link";
import { getLeaderboard } from "@/lib/data";

export const metadata = { title: "Contributors" };

export default async function ContributorsPage() {
  const rows = await getLeaderboard(100);
  return (
    <div className="max-w-3xl space-y-6">
      <h1 className="h-display text-5xl">Contributors</h1>
      <p className="max-w-xl text-ink-soft">
        The people keeping these times accurate. Adding a church earns 10 points, each time 5, and each approved correction 5.
      </p>
      {rows.length === 0 ? (
        <p className="text-ink-soft">
          No one yet. <Link href="/churches/new" className="link font-semibold text-ink">Add your parish</Link> and you&apos;ll be first.
        </p>
      ) : (
        <ol className="divide-y divide-line border-y border-line">
          {rows.map((r, i) => (
            <li key={r.username} className="grid grid-cols-[2.5rem_minmax(0,1fr)_auto] items-baseline gap-3 py-3.5">
              <span className="time font-display text-2xl font-bold text-ink-faint">{i + 1}</span>
              <span className="min-w-0">
                <Link href={`/u/${r.username}`} className="font-semibold hover:underline">{r.name}</Link>
                <span className="block truncate text-sm text-ink-soft">{r.parish || `@${r.username}`}</span>
              </span>
              <span className="time text-right">
                <span className="font-display text-2xl font-extrabold">{r.points}</span>
                <span className="block text-sm text-ink-soft">{r.total} {r.total === 1 ? "contribution" : "contributions"}</span>
              </span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
