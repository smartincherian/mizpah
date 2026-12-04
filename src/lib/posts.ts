import "server-only";
import { db } from "./db";
import type { Language, Tag } from "./posts-rules";

export const PAGE_SIZE = 20;

/**
 * A post as one viewer may see it. Anonymous posts carry no author for anyone but the author;
 * the Hail Mary total is filled in only on the viewer's own posts.
 */
export type Post = {
  id: number;
  title: string;
  body: string;
  language: Language;
  tag: Tag | null;
  verse_text: string;
  verse_ref: string;
  anonymous: boolean;
  hidden_at: string | null;
  created_at: string;
  updated_at: string;
  is_mine: boolean;
  author_name: string | null;
  author_username: string | null;
  prayed: boolean;
  hail_marys: number | null;
};

export type FeedQuery = {
  scope?: "all" | "buddies";
  language?: Language | null;
  tag?: Tag | null;
  authorId?: number | null;
  before?: number | null;
};

const SELECT = `
  SELECT p.id, p.title, p.body, p.language, p.tag, p.verse_text, p.verse_ref, p.anonymous,
         p.hidden_at, p.created_at, p.updated_at,
         (p.author_id = $1) AS is_mine,
         CASE WHEN p.anonymous AND p.author_id <> $1 THEN NULL ELSE u.name END AS author_name,
         CASE WHEN p.anonymous AND p.author_id <> $1 THEN NULL ELSE u.username END AS author_username,
         EXISTS (SELECT 1 FROM hail_marys h WHERE h.post_id = p.id AND h.user_id = $1) AS prayed,
         CASE WHEN p.author_id = $1 THEN (SELECT COUNT(*) FROM hail_marys h WHERE h.post_id = p.id) END AS hail_marys
  FROM posts p JOIN users u ON u.id = p.author_id
  WHERE u.suspended_at IS NULL AND (p.hidden_at IS NULL OR p.author_id = $1)`;

/** Newest first. Returns one page and whether there are older posts. */
export async function getFeed(viewerId: number, q: FeedQuery = {}): Promise<{ posts: Post[]; more: boolean }> {
  const params: unknown[] = [viewerId];
  const where: string[] = [];
  const add = (sql: string, v: unknown) => {
    params.push(v);
    where.push(sql.replace("?", `$${params.length}`));
  };
  if (q.scope === "buddies") {
    // Anonymous posts never appear here: it would tell you which buddy wrote them.
    where.push("NOT p.anonymous", "p.author_id IN (SELECT buddy_id FROM buddies WHERE user_id = $1)");
  }
  if (q.authorId) {
    add("p.author_id = ?", q.authorId);
    // On a profile, anonymous posts are listed only for their author.
    where.push("(NOT p.anonymous OR p.author_id = $1)");
  }
  if (q.language) add("p.language = ?", q.language);
  if (q.tag) add("p.tag = ?", q.tag);
  if (q.before) add("p.id < ?", q.before);
  params.push(PAGE_SIZE + 1);
  const rows = await db.all<Post>(
    `${SELECT} ${where.map((w) => `AND ${w}`).join(" ")} ORDER BY p.id DESC LIMIT $${params.length}`,
    params,
  );
  return { posts: rows.slice(0, PAGE_SIZE), more: rows.length > PAGE_SIZE };
}

export async function getPost(viewerId: number, id: number): Promise<Post | undefined> {
  return db.one<Post>(`${SELECT} AND p.id = $2`, [viewerId, id]);
}

export async function isBuddy(userId: number, buddyId: number): Promise<boolean> {
  const r = await db.one<{ yes: boolean }>(
    "SELECT EXISTS (SELECT 1 FROM buddies WHERE user_id = $1 AND buddy_id = $2) AS yes",
    [userId, buddyId],
  );
  return !!r?.yes;
}

/** Only for the member themself: how many people added them. */
export async function countAddedMe(userId: number): Promise<number> {
  const r = await db.one<{ n: number }>(
    "SELECT COUNT(*)::int AS n FROM buddies b JOIN users u ON u.id = b.user_id WHERE b.buddy_id = $1 AND u.suspended_at IS NULL",
    [userId],
  );
  return r?.n ?? 0;
}

/** Only for the member themself: the people they added. */
export async function getMyBuddies(userId: number): Promise<{ username: string; name: string }[]> {
  return db.all(
    `SELECT u.username, u.name FROM buddies b JOIN users u ON u.id = b.buddy_id
     WHERE b.user_id = $1 AND u.suspended_at IS NULL ORDER BY lower(u.name)`,
    [userId],
  );
}
