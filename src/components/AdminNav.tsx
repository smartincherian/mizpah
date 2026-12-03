import Link from "next/link";
import type { Role } from "@/lib/roles";
import { canEditSettings } from "@/lib/roles";

const LINK = "rounded-full px-3 py-1.5 text-[0.95rem] font-bold";

/** Sub-navigation shared by the admin pages. */
export default function AdminNav({ role, current }: { role: Role; current: "corrections" | "members" | "settings" }) {
  const items = [
    { key: "corrections", href: "/admin", label: "Corrections" },
    { key: "members", href: "/admin/members", label: "Members" },
    ...(canEditSettings(role) ? [{ key: "settings", href: "/admin/settings", label: "Settings" }] : []),
  ];
  return (
    <nav aria-label="Admin" className="flex flex-wrap gap-2">
      {items.map((i) => (
        <Link
          key={i.key}
          href={i.href}
          aria-current={i.key === current ? "page" : undefined}
          className={`${LINK} ${i.key === current ? "bg-primary text-white" : "bg-paper text-ink-soft hover:text-ink"}`}
        >
          {i.label}
        </Link>
      ))}
    </nav>
  );
}
