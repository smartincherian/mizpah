export const KINDS = ["mass", "confession", "adoration"] as const;
export type Kind = (typeof KINDS)[number];

export const KIND_LABEL: Record<Kind, string> = {
  mass: "Holy Mass",
  confession: "Confession",
  adoration: "Adoration",
};

/** Tailwind classes per sacrament: text colour, soft wash, solid dot. */
export const KIND_TONE: Record<Kind, { text: string; wash: string; dot: string }> = {
  mass: { text: "text-mass", wash: "bg-mass-wash", dot: "bg-mass" },
  confession: { text: "text-confession", wash: "bg-confession-wash", dot: "bg-confession" },
  adoration: { text: "text-adoration", wash: "bg-adoration-wash", dot: "bg-adoration-dot" },
};

export const KIND_HEX: Record<Kind, string> = { mass: "#2563eb", confession: "#6a3d9a", adoration: "#c4922f" };

export const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export const POINTS = {
  church_added: 10,
  schedule_added: 5,
  correction_approved: 5,
} as const;

/** "18:30" -> "6:30 PM" / "18:30" / "6:30 pm", following the viewer's locale. */
export function formatTime(hhmm: string, locale = "en-US"): string {
  if (!hhmm) return "";
  const [h, m] = hhmm.split(":").map(Number);
  try {
    return new Intl.DateTimeFormat(locale, { hour: "numeric", minute: "2-digit", timeZone: "UTC" }).format(
      new Date(Date.UTC(2000, 0, 1, h, m)),
    );
  } catch {
    return hhmm;
  }
}

// Countries whose road distances are in miles.
const MILE_REGIONS = new Set(["US", "GB", "LR", "MM"]);

export function usesMiles(locale: string): boolean {
  try {
    return MILE_REGIONS.has(new Intl.Locale(locale).maximize().region ?? "");
  } catch {
    return false;
  }
}

/** Great-circle distance in km. */
export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number) {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(a));
}

export function formatDistance(km: number, locale = "en-US"): string {
  const nf = (n: number, digits: number) =>
    new Intl.NumberFormat(locale, { maximumFractionDigits: digits }).format(n);
  if (usesMiles(locale)) {
    const mi = km / 1.609344;
    return mi < 0.1 ? `under ${nf(0.1, 1)} mi` : `${nf(mi, 1)} mi`;
  }
  return km < 1 ? `${nf(Math.round(km * 100) * 10, 0)} m` : `${nf(km, 1)} km`;
}

/** Catholic Churches sui iuris (rites), plus the Latin Church's 1962 Missal, which people often search for. */
export const RITES = [
  ["latin", "Latin (Roman)"],
  ["latin_tlm", "Latin – Traditional (1962 Missal)"],
  ["syro_malabar", "Syro-Malabar"],
  ["syro_malankara", "Syro-Malankara"],
  ["maronite", "Maronite"],
  ["ukrainian", "Ukrainian Greek Catholic"],
  ["ruthenian", "Ruthenian (Byzantine)"],
  ["melkite", "Melkite Greek Catholic"],
  ["romanian", "Romanian Greek Catholic"],
  ["slovak", "Slovak Greek Catholic"],
  ["hungarian", "Hungarian Greek Catholic"],
  ["chaldean", "Chaldean"],
  ["syriac", "Syriac Catholic"],
  ["armenian", "Armenian Catholic"],
  ["coptic", "Coptic Catholic"],
  ["ethiopian", "Ethiopian Catholic"],
  ["eritrean", "Eritrean Catholic"],
  ["other", "Other Eastern Catholic"],
] as const;
export type Rite = (typeof RITES)[number][0];
export const RITE_LABEL = Object.fromEntries(RITES) as Record<Rite, string>;
export const isRite = (v: string): v is Rite => v in RITE_LABEL;

/**
 * The first schedule after today, looking up to a week ahead. Same weekday a week
 * later counts too (daysAhead 7), for a church with something only once a week.
 */
export function nextAfterToday<T extends { day_of_week: number; start_time: string }>(
  schedules: T[],
  today: number,
): { schedule: T; daysAhead: number } | undefined {
  for (let ahead = 1; ahead <= 7; ahead++) {
    const d = (today + ahead) % 7;
    const first = schedules
      .filter((s) => s.day_of_week === d)
      .sort((a, b) => a.start_time.localeCompare(b.start_time))[0];
    if (first) return { schedule: first, daysAhead: ahead };
  }
  return undefined;
}

/** "tomorrow", "on Thursday", "next Monday". */
export function whenAhead(daysAhead: number, dayOfWeek: number) {
  if (daysAhead === 1) return "tomorrow";
  if (daysAhead === 7) return `next ${DAYS[dayOfWeek]}`;
  return `on ${DAYS[dayOfWeek]}`;
}

/**
 * Tag colours per rite (text on a light wash, all at least 4.5:1). Rites common in
 * Kerala get their own; the rest share one per liturgical family so the colours
 * stay easy to tell apart. Kept clear of the sacrament colours.
 */
const FAMILY = {
  byzantine: { fg: "#0b5f80", bg: "#e1f1f8" },
  alexandrian: { fg: "#7a4519", bg: "#f6ebe0" },
  eastSyriac: { fg: "#0f6b63", bg: "#ddf3ef" },
  westSyriac: { fg: "#a3401a", bg: "#fdebe3" },
};
export const RITE_TONE: Record<Rite, { fg: string; bg: string }> = {
  latin: { fg: "#3b3aa8", bg: "#ebebfd" },
  latin_tlm: { fg: "#8c1d40", bg: "#fbe8ee" },
  syro_malabar: FAMILY.eastSyriac,
  chaldean: FAMILY.eastSyriac,
  syro_malankara: FAMILY.westSyriac,
  syriac: FAMILY.westSyriac,
  maronite: { fg: "#56620f", bg: "#eff3d6" },
  ukrainian: FAMILY.byzantine,
  ruthenian: FAMILY.byzantine,
  melkite: FAMILY.byzantine,
  romanian: FAMILY.byzantine,
  slovak: FAMILY.byzantine,
  hungarian: FAMILY.byzantine,
  armenian: { fg: "#8f1a9e", bg: "#f8e6fb" },
  coptic: FAMILY.alexandrian,
  ethiopian: FAMILY.alexandrian,
  eritrean: FAMILY.alexandrian,
  other: { fg: "#4a5468", bg: "#eef0f4" },
};
