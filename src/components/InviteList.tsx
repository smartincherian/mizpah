"use client";

import { useActionState, useState } from "react";
import { createInvite, type FormState } from "@/lib/actions";
import { FormMessage, SubmitButton } from "./FormBits";

export function CreateInviteForm() {
  const [state, action] = useActionState<FormState, FormData>(createInvite, undefined);
  return (
    <form action={action} className="space-y-3">
      <FormMessage state={state} />
      <div>
        <label htmlFor="label" className="label">Who is it for? (optional)</label>
        <input id="label" name="label" maxLength={60} className="input" autoComplete="off" />
        <p className="hint">Just a name so you remember who it&apos;s for. Don&apos;t type phone numbers.</p>
      </div>
      <SubmitButton>Create invite link</SubmitButton>
    </form>
  );
}

export function CopyLinkButton({ link }: { link: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className="btn-quiet btn-sm"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(link);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        } catch {
          window.prompt("Copy this link", link);
        }
      }}
    >
      {copied ? "Copied" : "Copy link"}
    </button>
  );
}
