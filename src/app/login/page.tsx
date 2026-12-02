import Link from "next/link";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/AuthForms";
import { GoogleButton } from "@/components/GoogleButton";
import { getCurrentUser } from "@/lib/auth";
import { googleEnabled } from "@/lib/google";

export const metadata = { title: "Log in" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { next, error } = await searchParams;
  const nextPath = typeof next === "string" ? next : "/";
  if (await getCurrentUser()) redirect(nextPath);
  return (
    <div className="mx-auto max-w-sm space-y-6">
      <h1 className="h-display text-5xl">Welcome back</h1>
      {error === "google" && (
        <p role="alert" className="rounded-xl bg-paper p-3 text-[0.95rem]">
          Google sign-in didn&apos;t finish. Try again, or log in with your password.
        </p>
      )}
      {googleEnabled() && <GoogleButton next={nextPath} />}
      <LoginForm next={nextPath} />
      <p className="text-ink-soft">
        New here?{" "}
        <Link className="link font-semibold text-ink" href={`/register?next=${encodeURIComponent(nextPath)}`}>Create an account</Link>
      </p>
    </div>
  );
}
