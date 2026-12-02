import Link from "next/link";
import NearbyFinder from "@/components/NearbyFinder";
import { getRecentContributions } from "@/lib/data";
import { seasonFor } from "@/lib/liturgy";
import { getLocale } from "@/lib/locale";
import { siteOrigin } from "@/lib/site";

const FEED_TONE: Record<string, { text: string; wash: string }> = {
  church_added: { text: "text-primary", wash: "bg-primary-soft" },
  schedule_added: { text: "text-confession", wash: "bg-confession-wash" },
  correction_approved: { text: "text-adoration", wash: "bg-adoration-wash" },
};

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
  const [locale, site, feed] = await Promise.all([getLocale(), siteOrigin(), getRecentContributions(6)]);
  return (
    <div className="flex flex-col gap-10">
      <NearbyFinder locale={locale} site={site} season={{ name: season.name, note: season.note }} />

      {feed.length > 0 && (
        <section className="flex flex-col gap-3">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h2 className="h-section">Shared by the community</h2>
            <Link href="/contributors" className="link text-[0.95rem]">See all</Link>
          </div>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-3">
            {feed.map((f) => {
              const tone = FEED_TONE[f.kind] ?? FEED_TONE.church_added;
              return (
                <article key={f.id} className="card flex flex-col gap-2.5 p-4">
                  <div className="flex items-center gap-2.5">
                    <span className={`flex h-10 w-10 flex-none items-center justify-center rounded-full text-sm font-extrabold ${tone.wash} ${tone.text}`}>
                      {initials(f.name)}
                    </span>
                    <div className="min-w-0 text-[0.95rem] leading-tight">
                      <Link href={`/u/${f.username}`} className="font-extrabold text-ink hover:underline">{f.name}</Link>
                      <div className="text-sm text-ink-soft">{ago(f.created_at)}</div>
                    </div>
                  </div>
                  <p>{f.description}</p>
                  {f.church_id && f.church_name && (
                    <Link href={`/churches/${f.church_id}`} className="link text-[0.95rem]">{f.church_name}</Link>
                  )}
                </article>
              );
            })}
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
