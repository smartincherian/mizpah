import type { Metadata, Viewport } from "next";
import { Alegreya, Alegreya_Sans, Noto_Sans_Malayalam } from "next/font/google";
import Link from "next/link";
import { Suspense } from "react";
import NavTabs from "@/components/NavTabs";
import { getCurrentUser } from "@/lib/auth";
import { isStaff } from "@/lib/roles";
import { countPendingCorrections } from "@/lib/data";
import { logout } from "@/lib/actions";
import { seasonFor } from "@/lib/liturgy";
import { initials } from "@/lib/initials";
import "./globals.css";

// Every page reads live data, so always render per request.
export const dynamic = "force-dynamic";

const heading = Alegreya({ variable: "--font-heading", subsets: ["latin", "latin-ext"], weight: ["700", "800"] });
const body = Alegreya_Sans({ variable: "--font-body", subsets: ["latin", "latin-ext"], weight: ["400", "500", "700", "800"] });
// Malayalam posts: the browser downloads it only when a page has Malayalam text (unicode-range).
const malayalam = Noto_Sans_Malayalam({ variable: "--font-malayalam", subsets: ["malayalam"], preload: false });

export const metadata: Metadata = {
  title: { default: "Mizpah: find Mass, Confession and Adoration near you", template: "%s | Mizpah" },
  description:
    "Mass, Confession and Eucharistic Adoration times for Catholic churches worldwide, shared and kept up to date by the people who go there.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#ffffff" };

function Mark() {
  // A simple Latin cross on a rounded tile.
  return (
    <svg width="34" height="34" viewBox="0 0 30 30" aria-hidden="true">
      <rect width="30" height="30" rx="9" fill="var(--color-primary)" />
      <path d="M13.2 6h3.6v6h5.2v3.6h-5.2V24h-3.6v-8.4H8V12h5.2z" fill="var(--color-on-primary)" />
    </svg>
  );
}

async function Account() {
  const user = await getCurrentUser();
  if (!user) {
    return (
      <Link href="/login" className="btn-quiet whitespace-nowrap px-4 sm:px-5">
        Log in
      </Link>
    );
  }
  return (
    <Link
      href={`/u/${user.username}`}
      aria-label={`Your profile, ${user.name}`}
      className="flex h-11 w-11 items-center justify-center rounded-full bg-primary-soft text-[0.95rem] font-extrabold text-primary hover:bg-[#d4e3ff]"
    >
      {initials(user.name)}
    </Link>
  );
}

/** Admin review link and log out, on the right of the tab row. */
async function AccountExtras() {
  const user = await getCurrentUser();
  if (!user) return null;
  const pending = isStaff(user.role) ? await countPendingCorrections() : 0;
  return (
    <div className="ml-auto flex flex-none items-center gap-4 pr-3 pl-4 text-[0.95rem] font-bold text-ink-soft sm:pr-0">
      {isStaff(user.role) && (
        <Link href="/admin" className="flex items-center gap-1.5 hover:text-ink">
          Review
          {pending > 0 && (
            <span className="rounded-full bg-primary px-2 text-xs font-extrabold leading-5 text-on-primary">{pending}</span>
          )}
        </Link>
      )}
      <Link href="/invite" className="hover:text-ink">
        Invite
      </Link>
      <form action={logout}>
        <button className="font-bold hover:text-ink">Log out</button>
      </form>
    </div>
  );
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  const season = seasonFor();
  return (
    <html
      lang="en"
      className={`${heading.variable} ${body.variable} ${malayalam.variable} h-full antialiased`}
      style={{ ["--season" as string]: season.accent }}
    >
      <body className="flex min-h-full flex-col font-sans">
        <header className="border-b border-line bg-white">
          <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-3 px-4 py-2.5 sm:px-5 sm:py-3">
            <Link href="/" className="flex min-w-0 items-center gap-2 text-ink sm:gap-2.5">
              <Mark />
              <span className="font-display text-[1.375rem] font-extrabold tracking-tight sm:text-2xl">Mizpah</span>
            </Link>
            <div className="flex flex-none items-center gap-2">
              <Link
                href="/churches/new"
                aria-label="Add a church"
                className="btn w-11 px-0 text-[0.95rem] whitespace-nowrap sm:w-auto sm:px-4"
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
                  <path d="M12 5v14M5 12h14" />
                </svg>
                <span className="hidden sm:inline">Add church</span>
              </Link>
              <Suspense fallback={<span className="h-11 w-11" />}>
                <Account />
              </Suspense>
            </div>
          </div>
          <nav aria-label="Main" className="mx-auto flex max-w-[1200px] items-center gap-1 overflow-x-auto px-2 [scrollbar-width:none] sm:px-5">
            <NavTabs />
            <Suspense fallback={null}>
              <AccountExtras />
            </Suspense>
          </nav>
        </header>
        <main className="mx-auto w-full max-w-[1200px] flex-1 px-4 pt-6 pb-12 sm:px-5 sm:pt-7">{children}</main>
        <footer className="border-t border-line bg-white">
          <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-x-6 gap-y-2 px-5 py-6 text-sm text-ink-soft">
            <p>Times are shared by fellow parishioners. If something has changed, open the church and suggest a correction.</p>
            <p>Place search © OpenStreetMap contributors.</p>
            <p className="w-full">
              <Link href="/about" className="font-bold hover:text-ink">About</Link>
              {" · "}An independent initiative by lay Catholics. Not an official website of the Catholic Church or any diocese.
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}
