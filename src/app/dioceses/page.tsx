import Link from "next/link";
import { getDioceses } from "@/lib/data";

export const metadata = { title: "Dioceses" };

export default async function DiocesesPage() {
  const dioceses = await getDioceses();
  return (
    <div className="max-w-3xl space-y-6">
      <h1 className="h-display text-[clamp(34px,5vw,48px)]">Dioceses</h1>
      <p className="text-ink-soft">Browse churches by diocese, or see <Link href="/churches" className="link">all churches</Link>.</p>
      {dioceses.length === 0 ? (
        <p className="card p-5 text-ink-soft">
          No church has a diocese yet. Open a church and suggest a correction to add its diocese.
        </p>
      ) : (
        <ul className="grid gap-2.5 sm:grid-cols-2">
          {dioceses.map((d) => (
            <li key={d.name}>
              <Link href={`/dioceses/${encodeURIComponent(d.name)}`} className="card flex h-full items-center justify-between gap-4 px-4 py-3.5 text-ink">
                <span className="font-display text-xl font-bold">{d.name}</span>
                <span className="pill flex-none">
                  {d.churches} {d.churches === 1 ? "church" : "churches"}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
