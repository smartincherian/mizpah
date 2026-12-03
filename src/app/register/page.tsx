import Link from "next/link";
import { redirect } from "next/navigation";
import { RegisterForm } from "@/components/AuthForms";
import { GoogleButton } from "@/components/GoogleButton";
import { getCurrentUser } from "@/lib/auth";
import { InviteOnly } from "@/components/InviteOnly";
import { googleEnabled } from "@/lib/google";
import { noMembersYet } from "@/lib/members";

export const metadata = { title: "Create an account" };

export default async function RegisterPage({ searchParams }: PageProps<"/register">) {
  const { next } = await searchParams;
  const nextPath = typeof next === "string" ? next : "/";
  if (await getCurrentUser()) redirect(nextPath);
  if (!(await noMembersYet())) return <InviteOnly />;
  return (
    <div className="sheet mx-auto max-w-md space-y-5 p-6 sm:p-8">
      <h1 className="h-display text-[clamp(32px,5vw,44px)]">Join in</h1>
      <p className="text-ink-soft">
        With an account you can add churches and times, suggest corrections, and see everything you&apos;ve contributed on
        your profile.
      </p>
      {googleEnabled() && <GoogleButton next={nextPath} />}
      <RegisterForm next={nextPath} invite="" />
      <p className="text-ink-soft">
        Already have an account?{" "}
        <Link className="link" href={`/login?next=${encodeURIComponent(nextPath)}`}>Log in</Link>
      </p>
    </div>
  );
}
