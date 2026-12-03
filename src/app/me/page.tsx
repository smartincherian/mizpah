import { ProfileForm } from "@/components/AuthForms";
import { requireUser } from "@/lib/auth";

export const metadata = { title: "Edit profile" };

export default async function MePage() {
  const user = await requireUser("/me");
  return (
    <div className="sheet max-w-xl space-y-5 p-6 sm:p-8">
      <h1 className="h-display text-[clamp(34px,5vw,48px)]">Your profile</h1>
      <p className="text-ink-soft">Your name, parish and bio are visible to members. Your email is never shown.</p>
      <ProfileForm initial={user} />
    </div>
  );
}
