"use client";

import { useActionState } from "react";
import { login, register, updateProfile } from "@/lib/actions";
import { FormMessage, SubmitButton } from "./FormBits";

export function LoginForm({ next }: { next: string }) {
  const [state, action] = useActionState(login, undefined);
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="next" value={next} />
      <label className="block space-y-1.5">
        <span className="label">Email or username</span>
        <input name="identifier" required autoComplete="username" className="input w-full" />
      </label>
      <label className="block space-y-1.5">
        <span className="label">Password</span>
        <input name="password" type="password" required autoComplete="current-password" className="input w-full" />
      </label>
      <FormMessage state={state} />
      <SubmitButton className="btn w-full">Log in</SubmitButton>
    </form>
  );
}

export function RegisterForm({ next, invite }: { next: string; invite: string }) {
  const [state, action] = useActionState(register, undefined);
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="next" value={next} />
      <input type="hidden" name="invite" value={invite} />
      <label className="block space-y-1.5">
        <span className="label">Your name</span>
        <input name="name" required autoComplete="name" className="input w-full" />
      </label>
      <label className="block space-y-1.5">
        <span className="label">Username</span><span className="hint block">Shown on your public profile. Letters, numbers and _ only.</span>
        <input name="username" required pattern="[A-Za-z0-9_]{3,30}" className="input w-full" placeholder="john_paul" />
      </label>
      <label className="block space-y-1.5">
        <span className="label">Email</span><span className="hint block">Never shown to anyone.</span>
        <input name="email" type="email" required autoComplete="email" className="input w-full" />
      </label>
      <label className="block space-y-1.5">
        <span className="label">Password</span><span className="hint block">At least 8 characters.</span>
        <input name="password" type="password" required minLength={8} autoComplete="new-password" className="input w-full" />
      </label>
      <FormMessage state={state} />
      <SubmitButton className="btn w-full">Create account</SubmitButton>
    </form>
  );
}

export function ProfileForm({ initial }: { initial: { name: string; bio: string; parish: string } }) {
  const [state, action] = useActionState(updateProfile, undefined);
  return (
    <form action={action} className="space-y-4">
      <label className="block space-y-1.5">
        <span className="label">Name</span>
        <input name="name" required defaultValue={initial.name} className="input w-full" />
      </label>
      <label className="block space-y-1.5">
        <span className="label">Home parish</span>
        <input name="parish" defaultValue={initial.parish} className="input w-full" />
      </label>
      <label className="block space-y-1.5">
        <span className="label">About you</span>
        <textarea name="bio" rows={4} defaultValue={initial.bio} className="input w-full" />
      </label>
      <FormMessage state={state} />
      <SubmitButton>Save profile</SubmitButton>
    </form>
  );
}
