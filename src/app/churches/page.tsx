import Link from "next/link";
import { searchChurches } from "@/lib/data";
import { RITE_LABEL } from "@/lib/constants";

export const metadata = { title: "Churches" };

export default async function ChurchesPage({ searchParams }: PageProps<"/churches">) {
  const { q } = await searchParams;
  const query = typeof q === "string" ? q.trim() : "";
  const churches = await searchChurches(query, 80);
  return (
    <div className="max-w-3xl space-y-5">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h1 className="h-display text-[clamp(34px,5vw,48px)]">Churches</h1>
        <Link href="/dioceses" className="link">Browse by diocese</Link>
      </div>
      <form className="flex gap-2.5" role="search">
        <input name="q" defaultValue={query} aria-label="Search churches" placeholder="Name, town, address or diocese" className="input min-w-0 flex-1" />
        <button className="btn rounded-2xl px-6">Search</button>
      </form>
      {churches.length === 0 ? (
        <p className="card p-5 text-ink-soft">
          {query ? `No church matches “${query}”.` : "No churches have been added yet."}{" "}
          <Link href="/churches/new" className="link">Add one</Link>
        </p>
      ) : (
        <ul className="flex flex-col gap-2.5">
          {churches.map((c) => (
            <li key={c.id}>
              <Link href={`/churches/${c.id}`} className="card flex items-center gap-3 px-4 py-3.5 text-ink">
                <span className="min-w-0 flex-1">
                  <span className="block font-display text-xl font-bold">{c.name}</span>
                  <span className="block truncate text-[0.95rem] text-ink-soft">{c.address}</span>
                </span>
                {c.rite !== "latin" && <span className="pill-primary hidden flex-none sm:inline-flex">{RITE_LABEL[c.rite]}</span>}
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--color-ink-faint)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="flex-none">
                  <path d="M9 6l6 6-6 6" />
                </svg>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
