import { ProfileForm } from "@/components/AuthForms";
import { requireUser } from "@/lib/auth";

export const metadata = { title: "Edit profile" };

export default async function MePage() {
  const user = await requireUser("/me");
  return (
    <div className="max-w-lg space-y-6">
      <h1 className="h-display text-5xl">Your profile</h1>
      <p className="text-ink-soft">Your name, parish and bio are public. Your email is never shown.</p>
      <ProfileForm initial={user} />
    </div>
  );
}
