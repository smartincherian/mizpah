// Pure rules for posts: no database, so they can be unit-tested.

export const LANGUAGES = { en: "English", ml: "Malayalam" } as const;
export type Language = keyof typeof LANGUAGES;

export const TAGS = {
  met_jesus: "How I met Jesus",
  answered_prayer: "Answered prayer",
  reflection: "Reflection",
  bible_verse: "Bible verse",
} as const;
export type Tag = keyof typeof TAGS;

export const LIMITS = { title: 120, body: 5000, verse: 600, verseRef: 60 } as const;

export function isLanguage(v: unknown): v is Language {
  return typeof v === "string" && Object.hasOwn(LANGUAGES, v);
}

export function isTag(v: unknown): v is Tag {
  return typeof v === "string" && Object.hasOwn(TAGS, v);
}

export type PostInput = {
  title: string;
  body: string;
  language: Language;
  tag: Tag | null;
  verse_text: string;
  verse_ref: string;
  anonymous: boolean;
};

type Raw = Partial<Record<keyof PostInput, string | null | undefined>>;

/** Collapse runs of blank lines to one paragraph break and trim trailing spaces. */
export function normaliseBody(body: string): string {
  return body
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((l) => l.trimEnd())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Paragraphs as shown: split on blank lines; single line breaks stay inside a paragraph. */
export function paragraphs(body: string): string[] {
  return normaliseBody(body).split("\n\n").filter(Boolean);
}

/** Returns a clean post, or an error message for the author. */
export function parsePost(raw: Raw): PostInput | string {
  const title = (raw.title ?? "").trim().replace(/\s+/g, " ");
  const body = normaliseBody(raw.body ?? "");
  const verse_text = normaliseBody(raw.verse_text ?? "");
  const verse_ref = (raw.verse_ref ?? "").trim().replace(/\s+/g, " ");
  const language = raw.language || "en";
  const tag = raw.tag || null;

  if (!title) return "Give your post a title.";
  if (title.length > LIMITS.title) return `Keep the title under ${LIMITS.title} characters.`;
  if (!body) return "Write something to share.";
  if (body.length > LIMITS.body) return `Keep the post under ${LIMITS.body} characters.`;
  if (!isLanguage(language)) return "Choose English or Malayalam.";
  if (tag !== null && !isTag(tag)) return "Choose a tag from the list.";
  if (verse_text.length > LIMITS.verse) return `Keep the Bible verse under ${LIMITS.verse} characters.`;
  if (verse_ref.length > LIMITS.verseRef) return `Keep the verse reference under ${LIMITS.verseRef} characters.`;
  if (verse_ref && !verse_text) return "Add the verse text, or clear the reference.";

  return { title, body, language, tag, verse_text, verse_ref, anonymous: raw.anonymous === "on" };
}
