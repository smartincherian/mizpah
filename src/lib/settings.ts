import "server-only";
import { db } from "./db";
import { DEFAULT_INVITE_SETTINGS, type InviteSettings } from "./invites";

export async function getSettings(): Promise<InviteSettings> {
  const rows = await db.all<{ key: string; value: string }>("SELECT key, value FROM settings");
  const out = { ...DEFAULT_INVITE_SETTINGS };
  for (const { key, value } of rows) {
    if (!(key in DEFAULT_INVITE_SETTINGS)) continue;
    const n = Number(value);
    if (value.trim() !== "" && Number.isInteger(n) && n >= 0) out[key as keyof InviteSettings] = n;
  }
  return out;
}

export async function setSetting(key: keyof InviteSettings, value: number): Promise<void> {
  await db.run(
    "INSERT INTO settings (key, value) VALUES ($1, $2) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value",
    [key, String(value)],
  );
}
