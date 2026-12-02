/**
 * Liturgical season for a date (General Roman Calendar, simplified):
 * enough to colour the site the way a sanctuary is dressed today.
 */

export type Season = {
  name: string;
  /** Liturgical colour name. */
  color: "green" | "violet" | "rose" | "white" | "red";
  /** Accent used on the ribbon and primary buttons. */
  accent: string;
  /** Text colour that reads on the accent. */
  onAccent: string;
  /** Optional short note, e.g. "Advent begins Sunday". */
  note?: string;
};

const PALETTE: Record<Season["color"], { accent: string; onAccent: string }> = {
  green: { accent: "#2F6B3F", onAccent: "#FFFFFF" },
  violet: { accent: "#5B2A86", onAccent: "#FFFFFF" },
  rose: { accent: "#B9507E", onAccent: "#FFFFFF" },
  white: { accent: "#D4A63A", onAccent: "#14213D" }, // white vestments, gold trim
  red: { accent: "#A4161A", onAccent: "#FFFFFF" },
};

const DAY = 864e5;
const utc = (y: number, m: number, d: number) => Date.UTC(y, m, d);

/** Western Easter Sunday (anonymous Gregorian computus). */
function easter(y: number): number {
  const a = y % 19;
  const b = Math.floor(y / 100);
  const c = y % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return utc(y, month - 1, day);
}

/** First Sunday of Advent: the fourth Sunday before Christmas. */
function adventStart(y: number): number {
  const christmas = utc(y, 11, 25);
  const dow = new Date(christmas).getUTCDay();
  const fourth = christmas - (dow === 0 ? 7 : dow) * DAY;
  return fourth - 21 * DAY;
}

/** Baptism of the Lord: Sunday after 6 January (ends Christmas time). */
function baptismOfTheLord(y: number): number {
  const epiphany = utc(y, 0, 6);
  const dow = new Date(epiphany).getUTCDay();
  return epiphany + (7 - dow) * DAY;
}

function make(name: string, color: Season["color"], note?: string): Season {
  return { name, color, ...PALETTE[color], note };
}

export function seasonFor(date = new Date()): Season {
  const y = date.getUTCFullYear();
  const t = utc(y, date.getUTCMonth(), date.getUTCDate());
  const e = easter(y);
  const advent = adventStart(y);

  if (t >= advent && t < utc(y, 11, 25)) {
    return t === advent + 14 * DAY ? make("Gaudete Sunday", "rose") : make("Advent", "violet");
  }
  if (t >= utc(y, 11, 25) || t <= baptismOfTheLord(y)) return make("Christmas", "white");
  if (t === e - 21 * DAY) return make("Laetare Sunday", "rose");
  if (t === e - 7 * DAY) return make("Palm Sunday", "red");
  if (t === e - 2 * DAY) return make("Good Friday", "red");
  if (t >= e - 3 * DAY && t < e) return make("Sacred Triduum", "white");
  if (t >= e - 46 * DAY && t < e) return make("Lent", "violet");
  if (t === e + 49 * DAY) return make("Pentecost", "red");
  if (t >= e && t < e + 49 * DAY) return make("Easter", "white");

  const untilAdvent = Math.round((advent - t) / DAY);
  if (untilAdvent > 0 && untilAdvent <= 7) {
    return make("Ordinary Time", "green", untilAdvent === 1 ? "Advent begins tomorrow" : `Advent begins in ${untilAdvent} days`);
  }
  const ash = e - 46 * DAY;
  const untilLent = Math.round((ash - t) / DAY);
  if (untilLent > 0 && untilLent <= 7) {
    return make("Ordinary Time", "green", untilLent === 1 ? "Ash Wednesday is tomorrow" : `Lent begins in ${untilLent} days`);
  }
  return make("Ordinary Time", "green");
}
