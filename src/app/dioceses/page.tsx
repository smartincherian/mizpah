import Link from "next/link";
import { getDioceses } from "@/lib/data";

export const metadata = { title: "Dioceses" };

export default async function DiocesesPage() {
  const dioceses = await getDioceses();
  return (
    <div className="max-w-3xl space-y-6">
      <Link href="/churches" className="link text-ink-soft">All churches</Link>
      <h1 className="h-display text-5xl">Dioceses</h1>
      {dioceses.length === 0 ? (
        <p className="text-ink-soft">
          No church has a diocese yet. Open a church and suggest a correction to add its diocese.
        </p>
      ) : (
        <ul className="divide-y divide-line border-y border-line">
          {dioceses.map((d) => (
            <li key={d.name} className="flex items-baseline justify-between gap-4 py-3.5">
              <Link href={`/dioceses/${encodeURIComponent(d.name)}`} className="font-display text-xl font-bold hover:underline">
                {d.name}
              </Link>
              <span className="shrink-0 text-ink-soft">
                {d.churches} {d.churches === 1 ? "church" : "churches"}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
