import type { Metadata } from "next";
import Link from "next/link";
import { MembersOnly } from "@/components/MembersOnly";
import { PostCard } from "@/components/PostCard";
import { PostComposer } from "@/components/PostComposer";
import { getCurrentUser } from "@/lib/auth";
import { getLocale } from "@/lib/locale";
import { getFeed } from "@/lib/posts";
import { LANGUAGES, TAGS, isLanguage, isTag } from "@/lib/posts-rules";

export const metadata: Metadata = { title: "Community", robots: { index: false, follow: false } };

type Search = { feed?: string; lang?: string; tag?: string; before?: string };

function one(v: string | string[] | undefined): string {
  return Array.isArray(v) ? (v[0] ?? "") : (v ?? "");
}

export default async function CommunityPage({ searchParams }: PageProps<"/community">) {
  const user = await getCurrentUser();
  if (!user) return <MembersOnly next="/community" />;
  const sp = await searchParams;
  const scope = one(sp.feed) === "buddies" ? "buddies" : "all";
  const lang = one(sp.lang);
  const tag = one(sp.tag);
  const before = Number(one(sp.before)) || null;
  const filters = { language: isLanguage(lang) ? lang : null, tag: isTag(tag) ? tag : null };
  const [{ posts, more }, locale] = await Promise.all([
    getFeed(user.id, { scope, ...filters, before }),
    getLocale(),
  ]);

  const href = (s: Search) => {
    const q = new URLSearchParams();
    const all = { feed: scope === "buddies" ? "buddies" : undefined, lang: filters.language ?? undefined, tag: filters.tag ?? undefined, ...s };
    for (const [k, v] of Object.entries(all)) if (v) q.set(k, v);
    const qs = q.toString();
    return qs ? `/community?${qs}` : "/community";
  };
  const chip = (on: boolean) =>
    `flex-none rounded-full border px-3.5 py-1.5 text-[0.9rem] font-bold ${
      on ? "border-primary bg-primary text-on-primary" : "border-line bg-white text-ink-soft hover:text-ink"
    }`;

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <header className="space-y-1">
        <h1 className="h-display text-[clamp(30px,4.5vw,42px)]">Community</h1>
        <p className="text-ink-soft">How we met Jesus, shared among Catholic buddies. He stays at the centre.</p>
      </header>

      <PostComposer firstName={user.name.split(/\s+/)[0]} />

      <nav aria-label="Feed" className="flex gap-1 border-b border-line">
        {(["all", "buddies"] as const).map((s) => (
          <Link
            key={s}
            href={href({ feed: s === "buddies" ? "buddies" : undefined, before: undefined })}
            aria-current={scope === s ? "page" : undefined}
            className={`border-b-[3px] px-3 py-2.5 ${scope === s ? "border-primary font-extrabold" : "border-transparent font-bold text-ink-soft hover:text-ink"}`}
          >
            {s === "all" ? "Everyone" : "My buddies"}
          </Link>
        ))}
      </nav>

      <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]" aria-label="Filter posts">
        <Link href={href({ lang: undefined, tag: undefined, before: undefined })} className={chip(!filters.language && !filters.tag)}>All</Link>
        {Object.entries(LANGUAGES).map(([v, l]) => (
          <Link key={v} href={href({ lang: filters.language === v ? undefined : v, before: undefined })} className={chip(filters.language === v)}>{l}</Link>
        ))}
        {Object.entries(TAGS).map(([v, l]) => (
          <Link key={v} href={href({ tag: filters.tag === v ? undefined : v, before: undefined })} className={chip(filters.tag === v)}>{l}</Link>
        ))}
      </div>

      {posts.length === 0 ? (
        <div className="card space-y-3 p-6 text-ink-soft">
          {scope === "buddies" ? (
            <p>
              No posts from your buddies yet. Open someone&apos;s profile and tap <strong>Add as buddy</strong> to see their posts here.
            </p>
          ) : filters.language || filters.tag ? (
            <p>No posts match these filters yet.</p>
          ) : (
            <p>No posts yet. Be the first to share how you met Jesus.</p>
          )}
          <Link href="/invite" className="btn-quiet">Invite a buddy</Link>
        </div>
      ) : (
        <div className="space-y-4">
          {posts.map((p) => <PostCard key={p.id} post={p} locale={locale} />)}
        </div>
      )}

      {more && (
        <div className="text-center">
          <Link href={href({ before: String(posts[posts.length - 1].id) })} className="btn-quiet">Older posts</Link>
        </div>
      )}
    </div>
  );
}
