import AdminNav from "@/components/AdminNav";
import { SettingsForm } from "@/components/SettingsForm";
import { requireSuperadmin } from "@/lib/auth";
import { getSettings } from "@/lib/settings";

export const metadata = { title: "Settings" };

export default async function AdminSettingsPage() {
  const user = await requireSuperadmin();
  const settings = await getSettings();
  return (
    <div className="max-w-4xl space-y-6">
      <AdminNav role={user.role} current="settings" />
      <h1 className="h-display text-[clamp(34px,5vw,48px)]">Settings</h1>
      <SettingsForm settings={settings} />
    </div>
  );
}
