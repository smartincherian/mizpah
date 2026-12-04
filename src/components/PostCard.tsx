import Link from "next/link";
import type { Post } from "@/lib/posts";
import { TAGS, paragraphs } from "@/lib/posts-rules";
import { initials } from "@/lib/initials";
import { HailMaryButton } from "./HailMaryButton";

const ANON = "A Catholic buddy";

function ago(iso: string, locale: string): string {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  if (s < 60) return "just now";
  if (s < 3600) return rtf.format(-Math.floor(s / 60), "minute");
  if (s < 86400) return rtf.format(-Math.floor(s / 3600), "hour");
  if (s < 7 * 86400) return rtf.format(-Math.floor(s / 86400), "day");
  return new Date(iso).toLocaleDateString(locale, { day: "numeric", month: "short", year: "numeric" });
}

/** One post on the wall, a profile or its own page. `full` shows the whole text. */
export function PostCard({ post, locale, full = false }: { post: Post; locale: string; full?: boolean }) {
  const name = post.author_name ?? ANON;
  const paras = paragraphs(post.body);
  const long = !full && (paras.length > 3 || post.body.length > 600);
  const shown = long ? paras.slice(0, 3) : paras;
  const lang = post.language === "ml" ? "ml" : "en";

  return (
    <article className="card space-y-4 p-5 sm:p-6">
      <header className="flex items-center gap-3">
        <span
          aria-hidden="true"
          className="flex h-11 w-11 flex-none items-center justify-center rounded-full bg-primary-soft text-[0.95rem] font-extrabold text-primary"
        >
          {post.author_name ? initials(post.author_name) : "✝"}
        </span>
        <div className="min-w-0 flex-1 leading-tight">
          {post.author_username && !(post.anonymous && post.is_mine) ? (
            <Link href={`/u/${post.author_username}`} className="font-extrabold hover:underline">{name}</Link>
          ) : (
            <span className="font-extrabold">{post.anonymous ? ANON : name}</span>
          )}
          <span className="block text-sm text-ink-soft">
            <Link href={`/community/posts/${post.id}`} className="hover:underline">
              <time dateTime={post.created_at}>{ago(post.created_at, locale)}</time>
            </Link>
            {post.updated_at > post.created_at && " · edited"}
            {post.anonymous && post.is_mine && " · posted anonymously, only you know it's you"}
          </span>
        </div>
        {post.tag && <span className="pill pill-primary hidden sm:inline-flex">{TAGS[post.tag]}</span>}
      </header>

      {post.hidden_at && (
        <p className="rounded-2xl bg-[#fdf0f0] px-4 py-2 text-sm font-bold text-danger">Hidden by an admin. Only you can see it.</p>
      )}

      <div lang={lang} className="space-y-3">
        <h2 className="h-section">
          {full ? post.title : <Link href={`/community/posts/${post.id}`} className="hover:underline">{post.title}</Link>}
        </h2>
        {shown.map((p, i) => (
          <p key={i} className="whitespace-pre-line text-[1.05rem] leading-relaxed">{p}</p>
        ))}
        {long && (
          <Link href={`/community/posts/${post.id}`} className="link font-bold">Read more</Link>
        )}
        {post.verse_text && (!long || full) && (
          <blockquote className="border-l-4 border-primary bg-paper px-4 py-3 font-display text-[1.1rem] italic">
            <p className="whitespace-pre-line">{post.verse_text}</p>
            {post.verse_ref && <footer className="mt-1 text-sm font-bold not-italic text-ink-soft">{post.verse_ref}</footer>}
          </blockquote>
        )}
      </div>

      {post.tag && <span className="pill pill-primary sm:hidden">{TAGS[post.tag]}</span>}

      <footer className="flex flex-wrap items-center gap-3 border-t border-line-soft pt-3">
        {post.is_mine ? (
          <>
            <span className="text-[0.95rem] text-ink-soft">
              🙏 {post.hail_marys === 1 ? "1 Hail Mary" : `${post.hail_marys ?? 0} Hail Marys`} prayed for this
              <span className="sr-only">. Only you can see this number.</span>
            </span>
            {!post.hidden_at && (
              <Link href={`/community/posts/${post.id}/edit`} className="ml-auto text-[0.95rem] font-bold text-ink-soft hover:text-ink">Edit</Link>
            )}
          </>
        ) : (
          <HailMaryButton postId={post.id} prayed={post.prayed} />
        )}
      </footer>
    </article>
  );
}
