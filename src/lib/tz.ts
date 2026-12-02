import tzlookup from "@photostructure/tz-lookup";

/** IANA time zone (e.g. "Asia/Kolkata") for a map location, computed offline. */
export function timezoneFor(lat: number, lng: number): string {
  try {
    return tzlookup(lat, lng);
  } catch {
    return "UTC";
  }
}

const WEEKDAY: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

/** Day of week (0 = Sunday) and "HH:MM" wall-clock time right now in a time zone. */
export function nowIn(timeZone: string, at = new Date()): { day: number; time: string } {
  let parts: Intl.DateTimeFormatPart[];
  try {
    parts = new Intl.DateTimeFormat("en-US", {
      timeZone,
      weekday: "short",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(at);
  } catch {
    return nowIn("UTC", at);
  }
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return { day: WEEKDAY[get("weekday")] ?? 0, time: `${get("hour")}:${get("minute")}` };
}
