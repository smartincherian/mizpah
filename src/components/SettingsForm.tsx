"use client";

import { useActionState } from "react";
import { saveSettings, type FormState } from "@/lib/actions";
import type { InviteSettings } from "@/lib/invites";
import { FormMessage, SubmitButton } from "./FormBits";

export function SettingsForm({ settings }: { settings: InviteSettings }) {
  const [state, action] = useActionState<FormState, FormData>(saveSettings, undefined);
  return (
    <form action={action} className="sheet max-w-xl space-y-4 p-5">
      <FormMessage state={state} />
      <div>
        <label htmlFor="invite_limit_user" className="label">Invites for members</label>
        <input id="invite_limit_user" name="invite_limit_user" type="number" min={0} max={1000} step={1} required
          defaultValue={settings.invite_limit_user} className="input" />
        <p className="hint">How many open invite links each member can have at once (0 to 1000).</p>
      </div>
      <div>
        <label htmlFor="invite_limit_admin" className="label">Invites for admins</label>
        <input id="invite_limit_admin" name="invite_limit_admin" type="number" min={0} max={1000} step={1} required
          defaultValue={settings.invite_limit_admin} className="input" />
      </div>
      <SubmitButton>Save settings</SubmitButton>
    </form>
  );
}
