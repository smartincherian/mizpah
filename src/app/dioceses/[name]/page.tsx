import Link from "next/link";
import { notFound } from "next/navigation";
import Map from "@/components/Map";
import { getChurchesInDiocese } from "@/lib/data";

function nameFrom(raw: string) {
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

export async function generateMetadata({ params }: PageProps<"/dioceses/[name]">) {
  return { title: nameFrom((await params).name) };
}

export default async function DiocesePage({ params }: PageProps<"/dioceses/[name]">) {
  const churches = await getChurchesInDiocese(nameFrom((await params).name));
  if (churches.length === 0) notFound();
  const title = churches[0].diocese;
  const center: [number, number] = [churches[0].lat, churches[0].lng];

  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <nav aria-label="Breadcrumb" className="text-sm text-ink-soft">
          <Link href="/dioceses" className="font-bold text-primary hover:underline">Dioceses</Link> / {title}
        </nav>
        <h1 className="h-display text-[clamp(30px,4.5vw,52px)]">{title}</h1>
        <p className="text-ink-soft">
          {churches.length} {churches.length === 1 ? "church" : "churches"} listed. Tap one on the map or in the list.
        </p>
      </div>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        <ul className="order-2 flex flex-col gap-2.5 lg:order-1">
          {churches.map((c) => (
            <li key={c.id}>
              <Link href={`/churches/${c.id}`} className="card block px-4 py-3.5 text-ink">
                <span className="block font-display text-xl font-bold">{c.name}</span>
                <span className="block text-[0.95rem] text-ink-soft">{c.address}</span>
              </Link>
            </li>
          ))}
        </ul>
        <div className="order-1 lg:sticky lg:top-6 lg:order-2 lg:self-start">
          <Map
            center={center}
            zoom={12}
            fit
            className="h-80 lg:h-[30rem]"
            points={churches.map((c) => ({
              id: c.id,
              lat: c.lat,
              lng: c.lng,
              label: c.name,
              href: `/churches/${c.id}`,
              lines: [c.city || c.address],
            }))}
          />
        </div>
      </div>
    </div>
  );
}
