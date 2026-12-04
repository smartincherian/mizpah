"use client";

import { useOptimistic, startTransition } from "react";
import { toggleHailMary } from "@/lib/actions";

/** "I prayed a Hail Mary": shows only whether *you* prayed, never a count. */
export function HailMaryButton({ postId, prayed }: { postId: number; prayed: boolean }) {
  const [on, setOn] = useOptimistic(prayed);
  return (
    <form
      action={(fd) => {
        startTransition(async () => {
          setOn(!on);
          await toggleHailMary(fd);
        });
      }}
    >
      <input type="hidden" name="id" value={postId} />
      <input type="hidden" name="prayed" value={on ? "1" : "0"} />
      <button
        type="submit"
        aria-pressed={on}
        className={`inline-flex min-h-11 items-center gap-2 rounded-full border px-4 py-2 text-[0.95rem] font-extrabold transition-colors ${
          on ? "border-primary bg-primary-soft text-primary" : "border-line bg-white text-ink-soft hover:border-line-strong hover:text-ink"
        }`}
      >
        <span aria-hidden="true">🙏</span>
        {on ? "You prayed a Hail Mary" : "I prayed a Hail Mary"}
      </button>
    </form>
  );
}
