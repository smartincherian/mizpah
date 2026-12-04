"use client";

import { useActionState, useState } from "react";
import { createPost, updatePost } from "@/lib/actions";
import { LANGUAGES, LIMITS, TAGS, type PostInput } from "@/lib/posts-rules";
import { FormMessage, SubmitButton } from "./FormBits";

type Initial = PostInput & { id: number };

/**
 * Write or edit a post. On the wall it starts as a one-line prompt and opens on tap, like a
 * status box; on the edit page it starts open.
 */
export function PostComposer({ firstName, initial }: { firstName?: string; initial?: Initial }) {
  const [state, action] = useActionState(initial ? updatePost : createPost, undefined);
  const [open, setOpen] = useState(!!initial);
  const [verse, setVerse] = useState(!!initial?.verse_text);
  const [lang, setLang] = useState(initial?.language ?? "en");

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="card flex w-full items-center gap-3 p-4 text-left text-ink-soft hover:border-line-strong"
      >
        <span className="flex-1 rounded-full bg-paper px-4 py-3">
          {firstName ? `What has Jesus done for you, ${firstName}?` : "Share how you met Jesus…"}
        </span>
        <span className="btn">Post</span>
      </button>
    );
  }

  return (
    <form action={action} className="card space-y-4 p-5 sm:p-6">
      {initial && <input type="hidden" name="id" value={initial.id} />}
      <label className="block space-y-1.5">
        <span className="label">Title</span>
        <input
          name="title"
          required
          maxLength={LIMITS.title}
          defaultValue={initial?.title}
          lang={lang}
          autoFocus={!initial}
          className="input w-full"
          placeholder="The day I went back to Confession"
        />
      </label>
      <label className="block space-y-1.5">
        <span className="label">Your post</span>
        <span className="hint block">Plain text. Leave an empty line between paragraphs.</span>
        <textarea
          name="body"
          required
          rows={7}
          maxLength={LIMITS.body}
          defaultValue={initial?.body}
          lang={lang}
          className="input w-full leading-relaxed"
        />
      </label>

      {verse ? (
        <fieldset className="space-y-3 rounded-2xl bg-paper p-4">
          <legend className="label px-1">Bible verse</legend>
          <textarea name="verse_text" rows={2} maxLength={LIMITS.verse} defaultValue={initial?.verse_text} lang={lang} className="input w-full" placeholder="Be still, and know that I am God." />
          <input name="verse_ref" maxLength={LIMITS.verseRef} defaultValue={initial?.verse_ref} className="input w-full" placeholder="Psalm 46:10" />
        </fieldset>
      ) : (
        <button type="button" onClick={() => setVerse(true)} className="link font-bold">+ Add a Bible verse</button>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block space-y-1.5">
          <span className="label">Language</span>
          <select name="language" value={lang} onChange={(e) => setLang(e.target.value as typeof lang)} className="input w-full">
            {Object.entries(LANGUAGES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </label>
        <label className="block space-y-1.5">
          <span className="label">Tag (optional)</span>
          <select name="tag" defaultValue={initial?.tag ?? ""} className="input w-full">
            <option value="">No tag</option>
            {Object.entries(TAGS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </label>
      </div>

      <label className="flex items-start gap-3">
        <input type="checkbox" name="anonymous" defaultChecked={initial?.anonymous} className="mt-1 h-5 w-5 accent-[var(--color-primary)]" />
        <span>
          <span className="font-bold">Post anonymously</span>
          <span className="hint block">Shown as “A Catholic buddy”, with no link to your profile. Admins can see it&apos;s you only if it is reported.</span>
        </span>
      </label>

      <FormMessage state={state} />
      <div className="flex flex-wrap gap-3">
        <SubmitButton>{initial ? "Save changes" : "Post"}</SubmitButton>
        {!initial && (
          <button type="button" onClick={() => setOpen(false)} className="btn-quiet">Cancel</button>
        )}
      </div>
    </form>
  );
}
