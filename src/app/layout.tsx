import type { Metadata, Viewport } from "next";
import { Alegreya, Alegreya_Sans } from "next/font/google";
import Link from "next/link";
import { Suspense } from "react";
import { getCurrentUser } from "@/lib/auth";
import { countPendingCorrections } from "@/lib/data";
import { logout } from "@/lib/actions";
import { seasonFor } from "@/lib/liturgy";
import "./globals.css";

// Every page reads live data, so always render per request.
export const dynamic = "force-dynamic";

const heading = Alegreya({ variable: "--font-heading", subsets: ["latin", "latin-ext"], weight: ["700", "800"] });
const body = Alegreya_Sans({ variable: "--font-body", subsets: ["latin", "latin-ext"], weight: ["400", "500", "700"] });

export const metadata: Metadata = {
  title: { default: "MyCatholicBuddy: find Mass, Confession and Adoration near you", template: "%s | MyCatholicBuddy" },
  description:
    "Mass, Confession and Eucharistic Adoration times for Catholic churches worldwide, shared and kept up to date by the people who go there.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1 };

function Mark() {
  // A simple Latin cross on a rounded tile.
  return (
    <svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true">
      <rect width="30" height="30" rx="8" fill="var(--season)" />
      <path d="M13.2 6h3.6v6h5.2v3.6h-5.2V24h-3.6v-8.4H8V12h5.2z" fill="var(--on-season)" />
    </svg>
  );
}

async function Account() {
  const user = await getCurrentUser();
  if (!user) {
    return (
      <Link href="/login" className="btn-quiet px-4 py-1.5">
        Log in
      </Link>
    );
  }
  const pending = user.is_admin ? await countPendingCorrections() : 0;
  return (
    <>
      {!!user.is_admin && (
        <Link href="/admin" className="hover:text-ink">
          Review
          {pending > 0 && (
            <span className="ml-1 rounded-full bg-season px-1.5 text-xs font-bold text-on-season">{pending}</span>
          )}
        </Link>
      )}
      <Link href={`/u/${user.username}`} className="font-semibold text-ink hover:underline">
        {user.name.split(" ")[0]}
      </Link>
      <form action={logout}>
        <button className="hover:text-ink">Log out</button>
      </form>
    </>
  );
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  const season = seasonFor();
  return (
    <html
      lang="en"
      className={`${heading.variable} ${body.variable} h-full antialiased`}
      style={{ ["--season" as string]: season.accent, ["--on-season" as string]: season.onAccent }}
    >
      <body className="flex min-h-full flex-col font-sans">
        <header className="border-b border-line bg-white">
          <nav className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-5 py-3">
            <Link href="/" className="flex items-center gap-2.5">
              <Mark />
              <span className="font-display text-[1.45rem] font-extrabold tracking-tight">MyCatholicBuddy</span>
            </Link>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-[0.95rem] text-ink-soft">
              <Link href="/churches" className="hover:text-ink">Churches</Link>
              <Link href="/churches/new" className="hover:text-ink">Add a church</Link>
              <Link href="/contributors" className="hover:text-ink">Contributors</Link>
              <Suspense fallback={<span className="w-16" />}>
                <Account />
              </Suspense>
            </div>
          </nav>
        </header>
        <div className="bg-season text-on-season">
          <p className="mx-auto max-w-6xl px-5 py-1 text-sm">
            <span className="font-semibold">{season.name}</span>
            {season.note && <span className="opacity-85">. {season.note}</span>}
          </p>
        </div>
        <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-8 sm:py-10">{children}</main>
        <footer className="border-t border-line">
          <div className="mx-auto max-w-6xl px-5 py-6 text-sm text-ink-soft">
            <p>Times are shared by fellow parishioners. If something has changed, open the church and suggest a correction.</p>
            <p className="mt-1 text-ink-faint">Place search © OpenStreetMap contributors.</p>
          </div>
        </footer>
      </body>
    </html>
  );
}
