import Link from "next/link";
import NearbyFinder from "@/components/NearbyFinder";
import { getLocale } from "@/lib/locale";
import { siteOrigin } from "@/lib/site";

export default async function Home() {
  const [locale, site] = await Promise.all([getLocale(), siteOrigin()]);
  return (
    <div className="space-y-14">
      <NearbyFinder locale={locale} site={site} />
      <p className="max-w-xl border-t border-line pt-8 text-ink-soft">
        Every time here is shared by people who go to that church. Missing yours?{" "}
        <Link href="/churches/new" className="link font-semibold text-ink">Add your parish</Link>
      </p>
    </div>
  );
}
