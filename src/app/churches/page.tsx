import Link from "next/link";
import { searchChurches } from "@/lib/data";
import { RITE_LABEL } from "@/lib/constants";

export const metadata = { title: "Churches" };

export default async function ChurchesPage({ searchParams }: PageProps<"/churches">) {
  const { q } = await searchParams;
  const query = typeof q === "string" ? q.trim() : "";
  const churches = await searchChurches(query, 80);
  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h1 className="h-display text-5xl">Churches</h1>
        <Link href="/dioceses" className="link text-ink-soft">Browse by diocese</Link>
      </div>
      <form className="flex gap-2" role="search">
        <input name="q" defaultValue={query} aria-label="Search churches" placeholder="Name, town, address or diocese" className="input flex-1" />
        <button className="btn-quiet">Search</button>
      </form>
      {churches.length === 0 ? (
        <p className="text-ink-soft">
          {query ? `No church matches “${query}”.` : "No churches have been added yet."}{" "}
          <Link href="/churches/new" className="link font-semibold text-ink">Add one</Link>
        </p>
      ) : (
        <ul className="divide-y divide-line border-y border-line">
          {churches.map((c) => (
            <li key={c.id} className="py-3.5">
              <Link href={`/churches/${c.id}`} className="font-display text-xl font-bold hover:underline">{c.name}</Link>
              <p className="text-ink-soft">
                {c.address}
                {c.rite !== "latin" && <span className="ml-2 text-sm">({RITE_LABEL[c.rite]})</span>}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
