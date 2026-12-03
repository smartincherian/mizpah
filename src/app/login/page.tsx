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
    <div className="sheet mx-auto max-w-md space-y-5 p-6 sm:p-8">
      <h1 className="h-display text-[clamp(32px,5vw,44px)]">Welcome back</h1>
      {error === "google" && (
        <p role="alert" className="rounded-2xl border border-[#f0c9ca] bg-[#fdf0f0] px-4 py-3 text-[0.95rem] font-bold text-danger">
          Google sign-in didn&apos;t finish. Try again, or log in with your password.
        </p>
      )}
      {error === "suspended" && (
        <p role="alert" className="rounded-2xl border border-[#f0c9ca] bg-[#fdf0f0] px-4 py-3 text-[0.95rem] font-bold text-danger">
          This account is suspended. Contact an admin if you think this is a mistake.
        </p>
      )}
      {googleEnabled() && <GoogleButton next={nextPath} />}
      <LoginForm next={nextPath} />
      <p className="text-ink-soft">
        New here?{" "}
        <Link className="link" href={`/register?next=${encodeURIComponent(nextPath)}`}>Create an account</Link>
      </p>
    </div>
  );
}
