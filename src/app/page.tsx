import Link from "next/link";
import NearbyFinder from "@/components/NearbyFinder";
import { getCurrentUser } from "@/lib/auth";
import { getRecentChurchActivity, nextMassFor } from "@/lib/data";
import { formatTime, whenAhead } from "@/lib/constants";
import { seasonFor } from "@/lib/liturgy";
import { getLocale } from "@/lib/locale";
import { siteOrigin } from "@/lib/site";

type Activity = Awaited<ReturnType<typeof getRecentChurchActivity>>[number];

function plural(n: number, one: string, many = `${one}s`) {
  return `${n} ${n === 1 ? one : many}`;
}

/** One line per church: "Added this church with 6 times", "Added 3 times", "Corrected the details". */
function summary(a: Activity) {
  if (a.added) return a.times ? `Added this church with ${plural(a.times, "time")}` : "Added this church";
  if (a.times) return `Added ${plural(a.times, "time")}${a.fixes ? ` and ${plural(a.fixes, "correction")}` : ""}`;
  return a.fixes > 1 ? `Made ${plural(a.fixes, "correction")}` : "Corrected the details";
}

function tone(a: Activity) {
  if (a.added) return "bg-primary-soft text-primary";
  if (a.times) return "bg-confession-wash text-confession";
  return "bg-adoration-wash text-adoration";
}

function initials(name: string) {
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

function ago(iso: string) {
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 864e5);
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days} days ago`;
  if (days < 14) return "Last week";
  return `${Math.floor(days / 7)} weeks ago`;
}

export default async function Home() {
  const season = seasonFor();
  const [locale, site, feed, user] = await Promise.all([getLocale(), siteOrigin(), getRecentChurchActivity(6), getCurrentUser()]);
  const nextMass = await nextMassFor(feed);
  return (
    <div className="flex flex-col gap-10">
      <NearbyFinder locale={locale} site={site} season={{ name: season.name, note: season.note }} />

      {feed.length > 0 && (
        <section className="flex flex-col gap-3">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h2 className="h-section">Shared by the community</h2>
            <Link href="/community" className="link text-[0.95rem]">See all</Link>
          </div>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-3">
            {feed.map((f) => (
              <article key={f.church_id} className="card flex flex-col gap-2 p-4">
                <Link href={`/churches/${f.church_id}`} className="font-display text-lg leading-snug font-bold text-ink hover:underline">
                  {f.church_name}
                  {f.city ? <span className="font-sans text-[0.95rem] font-medium text-ink-soft">, {f.city}</span> : null}
                </Link>
                {(() => {
                  const m = nextMass.get(f.church_id);
                  if (!m) return null;
                  return (
                    <p className="flex items-center gap-2 rounded-xl bg-mass-wash px-3 py-2 text-mass">
                      <span className="h-2 w-2 flex-none rounded-full bg-mass" aria-hidden="true" />
                      <span className="text-[0.95rem] font-bold">
                        Next Mass {m.daysAhead === 0 ? "today" : whenAhead(m.daysAhead, m.day_of_week)} at{" "}
                        <span className="time font-extrabold">{formatTime(m.start_time, locale)}</span>
                      </span>
                    </p>
                  );
                })()}
                <p className="text-[0.95rem] text-ink-soft">{summary(f)}</p>
                <div className="mt-auto flex items-center gap-2 pt-1 text-sm text-ink-soft">
                  {user ? (
                    <>
                      <span className={`flex h-7 w-7 flex-none items-center justify-center rounded-full text-[0.7rem] font-extrabold ${tone(f)}`}>
                        {initials(f.name)}
                      </span>
                      <span className="min-w-0 truncate">
                        <Link href={`/u/${f.username}`} className="font-bold text-ink hover:underline">{f.name}</Link>, {ago(f.last_at).toLowerCase()}
                      </span>
                    </>
                  ) : (
                    <span>{ago(f.last_at)}</span>
                  )}
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      <Link
        href="/churches/new"
        className="flex flex-wrap items-center gap-3.5 rounded-[20px] border-[1.5px] border-dashed border-line-strong p-5 text-ink transition-colors hover:bg-white"
      >
        <div className="flex-[1_1_260px]">
          <div className="font-display text-[1.4rem] font-extrabold">Missing your parish?</div>
          <div className="text-ink-soft">Add it in two minutes and help others find Mass.</div>
        </div>
        <span className="btn">Add your parish</span>
      </Link>
    </div>
  );
}
