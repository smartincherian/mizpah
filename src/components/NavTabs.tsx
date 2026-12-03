"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/", label: "Nearby", match: (p: string) => p === "/" },
  { href: "/churches", label: "Churches", match: (p: string) => p.startsWith("/churches") || p.startsWith("/schedules") },
  { href: "/dioceses", label: "Dioceses", match: (p: string) => p.startsWith("/dioceses") },
  { href: "/community", label: "Community", match: (p: string) => p.startsWith("/community") || p.startsWith("/u/") || p.startsWith("/invite") },
];

/** The main tab row under the header, underlining the current section. */
export default function NavTabs() {
  const path = usePathname();
  return (
    <>
      {TABS.map((t) => {
        const on = t.match(path);
        return (
          <Link
            key={t.href}
            href={t.href}
            aria-current={on ? "page" : undefined}
            className={`flex-none border-b-[3px] px-2.5 py-2.5 text-[0.95rem] sm:px-3 ${
              on ? "border-primary font-extrabold text-ink" : "border-transparent font-bold text-ink-soft hover:text-ink"
            }`}
          >
            {t.label}
          </Link>
        );
      })}
    </>
  );
}
