"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import Map, { type MapPoint } from "./Map";
import PlaceSearch from "./PlaceSearch";
import { RitePill } from "./RitePill";
import { getBrowserLocation } from "./geo";
import {
  DAYS,
  KINDS,
  KIND_LABEL,
  KIND_TONE,
  RITES,
  RITE_LABEL,
  formatDistance,
  formatTime,
  usesMiles,
  whenAhead,
  type Kind,
  type Rite,
} from "@/lib/constants";

type Schedule = {
  id: number;
  kind: Kind;
  day_of_week: number;
  start_time: string;
  end_time: string;
  language: string;
  rite: Rite | "";
};
type Result = {
  id: number;
  name: string;
  address: string;
  lat: number;
  lng: number;
  rite: Rite;
  distance_km: number;
  local_day: number;
  local_time: string;
  schedules: Schedule[];
};
/** The soonest time after today, sent when nothing is left today. */
type Later = {
  church_id: number;
  church_name: string;
  lat: number;
  lng: number;
  distance_km: number;
  rite: Rite;
  schedule: Schedule;
  daysAhead: number;
};
type Filters = { origin: [number, number] | null; kind: Kind; day: string; radiusKm: number; rite: Rite | "" };

const KM_STEPS = [2, 5, 10, 25, 50, 100];
const MI_STEPS = [1, 3, 5, 15, 30, 60];
const SHORT: Record<Kind, string> = { mass: "Mass", confession: "Confession", adoration: "Adoration" };

/** The first schedule still to come today at a church (in its own time zone). */
function nextToday(r: Result): Schedule | undefined {
  return r.schedules.find((s) => s.day_of_week === r.local_day && s.start_time >= r.local_time);
}

function minutesUntil(r: Result, s: Schedule) {
  const [h1, m1] = r.local_time.split(":").map(Number);
  const [h2, m2] = s.start_time.split(":").map(Number);
  return h2 * 60 + m2 - (h1 * 60 + m1);
}

function inMinutes(n: number) {
  if (n <= 0) return "now";
  if (n < 60) return `in ${n} min`;
  const h = Math.floor(n / 60);
  const m = n % 60;
  return `in ${h} hr${m ? ` ${m} min` : ""}`;
}

/** Split a localized time into its number and AM/PM parts, for the big time badges. */
function splitTime(t: string): [string, string] {
  const m = t.match(/^(.*?)\s*([^\d\s:.]+\.?)$/);
  return m ? [m[1], m[2]] : [t, ""];
}

const PIN = (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z" />
    <circle cx="12" cy="9.5" r="2.5" />
  </svg>
);

export default function NearbyFinder({
  locale,
  site,
  season,
}: {
  locale: string;
  site: string;
  season: { name: string; note?: string };
}) {
  const miles = usesMiles(locale);
  const [filters, setFilters] = useState<Filters>({
    origin: null,
    kind: "mass",
    day: "today",
    radiusKm: miles ? 5 * 1.609344 : 10,
    rite: "",
  });
  const { origin, kind, day, radiusKm, rite } = filters;
  const [originLabel, setOriginLabel] = useState("");
  const [results, setResults] = useState<Result[] | null>(null);
  const [later, setLater] = useState<Later | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const abortRef = useRef<AbortController | null>(null);

  async function search(next: Filters) {
    setFilters(next);
    if (!next.origin) return;
    abortRef.current?.abort();
    const ctrl = (abortRef.current = new AbortController());
    const params = new URLSearchParams({
      lat: String(next.origin[0]),
      lng: String(next.origin[1]),
      radius: String(next.radiusKm),
      kind: next.kind,
    });
    if (next.day !== "") params.set("day", next.day);
    if (next.rite) params.set("rite", next.rite);
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/nearby?${params}`, { signal: ctrl.signal });
      const data = await res.json();
      setResults(data.results ?? []);
      setLater(data.later ?? null);
      setLoading(false);
    } catch (e) {
      if ((e as Error).name === "AbortError") return;
      setError("Couldn't load churches. Check your connection and try again.");
      setLoading(false);
    }
  }

  async function locate() {
    setError("");
    setLoading(true);
    try {
      const pos = await getBrowserLocation();
      setOriginLabel("you");
      await search({ ...filters, origin: pos });
    } catch (e) {
      setError((e as Error).message);
      setLoading(false);
    }
  }

  const isToday = day === "today";
  const away = (km: number) =>
    originLabel === "you" ? `${formatDistance(km, locale)} away` : `${formatDistance(km, locale)} from ${originLabel}`;

  // Soonest thing still to come today, across all results.
  let soonest: { r: Result; s: Schedule } | undefined;
  if (isToday && results) {
    for (const r of results) {
      const s = nextToday(r);
      if (!s) continue;
      if (!soonest || minutesUntil(r, s) < minutesUntil(soonest.r, soonest.s)) soonest = { r, s };
    }
  }

  const points: MapPoint[] = (results ?? []).map((r) => {
    const next = isToday ? nextToday(r) : undefined;
    return {
      id: r.id,
      lat: r.lat,
      lng: r.lng,
      label: r.name,
      href: `/churches/${r.id}`,
      lines: [away(r.distance_km), ...(next ? [`Next ${SHORT[kind]} ${formatTime(next.start_time, locale)}`] : [])],
    };
  });

  const nextBadge = soonest ? splitTime(formatTime(soonest.s.start_time, locale)) : null;
  const list = results ?? [];

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-3.5">
        <p className="pill self-start bg-white">
          <span className="h-2 w-2 rounded-full bg-season" aria-hidden="true" />
          {season.name}
          {season.note ? <span className="font-medium">· {season.note}</span> : null}
        </p>
        <h1 className="h-display text-[clamp(34px,5vw,56px)]">Where can I pray today?</h1>
        <p className="max-w-[620px] text-ink-soft">
          Mass, Confession and Adoration times near you, shared and kept up to date by the people who go there.
        </p>

        <div className="mt-1 flex flex-wrap items-start gap-2.5" role="search">
          <button
            type="button"
            onClick={locate}
            className="flex h-[52px] flex-none items-center gap-2 rounded-2xl border border-line bg-white px-4 font-bold text-ink hover:border-line-strong"
          >
            <span className="text-primary">{PIN}</span>
            {loading && !results ? "Finding you…" : originLabel ? (originLabel === "you" ? "Near you" : originLabel) : "Use my location"}
          </button>
          <div className="min-w-[260px] flex-1">
            <PlaceSearch
              placeholder="Town, area or address"
              onSelect={(h) => {
                setOriginLabel(h.label.split(",")[0]);
                search({ ...filters, origin: [h.lat, h.lng] });
              }}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="What are you looking for">
          {KINDS.map((k) => (
            <button
              key={k}
              type="button"
              aria-pressed={kind === k}
              onClick={() => search({ ...filters, kind: k })}
              className="toggle"
            >
              <span className={`h-2 w-2 rounded-full ${kind === k ? "bg-white" : KIND_TONE[k].dot}`} aria-hidden="true" />
              {SHORT[k]}
            </button>
          ))}
          <details className="group relative">
            <summary className="toggle cursor-pointer list-none text-ink-soft [&::-webkit-details-marker]:hidden">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <path d="M4 6h16M7 12h10M10 18h4" />
              </svg>
              More options
            </summary>
            <div className="card absolute left-0 z-20 mt-2 grid w-[min(92vw,560px)] gap-3 p-4 shadow-[0_8px_30px_rgba(15,30,61,0.12)] sm:grid-cols-3">
              <label className="space-y-1">
                <span className="label block">When</span>
                <select value={day} onChange={(e) => search({ ...filters, day: e.target.value })} className="input w-full">
                  <option value="today">Today</option>
                  <option value="">Any day</option>
                  {DAYS.map((d, i) => (
                    <option key={d} value={i}>
                      {d}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span className="label block">Within</span>
                <select
                  value={radiusKm}
                  onChange={(e) => search({ ...filters, radiusKm: Number(e.target.value) })}
                  className="input w-full"
                >
                  {(miles
                    ? MI_STEPS.map((m) => [m * 1.609344, `${m} mi`] as const)
                    : KM_STEPS.map((k) => [k, `${k} km`] as const)
                  ).map(([v, label]) => (
                    <option key={label} value={v}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span className="label block">Rite</span>
                <select
                  value={rite}
                  onChange={(e) => search({ ...filters, rite: e.target.value as Rite | "" })}
                  className="input w-full"
                >
                  <option value="">Any rite</option>
                  {RITES.map(([v, label]) => (
                    <option key={v} value={v}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </details>
        </div>

        {error ? (
          <p role="alert" className="font-bold text-danger">
            {error}
          </p>
        ) : null}
      </section>

      {origin ? (
        <section className="flex flex-wrap items-start gap-5" aria-live="polite">
          <div className="flex min-w-0 flex-[1_1_360px] flex-col gap-3">
            {soonest && nextBadge ? (
              <section aria-label="Next near you" className="flex flex-col gap-3.5 rounded-3xl bg-primary p-5 text-on-primary">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="eyebrow">Next near {originLabel === "you" ? "you" : originLabel}</p>
                    <p className="mt-1.5 font-display text-[1.65rem] leading-tight font-extrabold">
                      {KIND_LABEL[soonest.s.kind]} {inMinutes(minutesUntil(soonest.r, soonest.s))}
                    </p>
                    <p className="mt-1.5 text-[1.05rem] font-bold">{soonest.r.name}</p>
                    <p className="text-[0.95rem]">
                      {[
                        formatDistance(soonest.r.distance_km, locale),
                        soonest.s.language,
                        RITE_LABEL[(soonest.s.rite || soonest.r.rite) as Rite],
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </div>
                  <div className="time min-w-[70px] flex-none rounded-2xl bg-white/15 px-3 py-2.5 text-center">
                    <div className="text-2xl leading-none font-extrabold">{nextBadge[0]}</div>
                    {nextBadge[1] ? <div className="mt-0.5 text-[0.8rem] font-bold">{nextBadge[1]}</div> : null}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2.5">
                  <a
                    href={`https://www.google.com/maps/dir/?api=1&destination=${soonest.r.lat},${soonest.r.lng}`}
                    target="_blank"
                    rel="noreferrer"
                    className="flex h-[46px] flex-[1_1_140px] items-center justify-center gap-2 rounded-full bg-white font-extrabold text-ink hover:bg-primary-soft"
                  >
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M3 11l18-8-8 18-2-8z" />
                    </svg>
                    Directions
                  </a>
                  <Link
                    href={`/churches/${soonest.r.id}`}
                    className="flex h-[46px] flex-[1_1_140px] items-center justify-center rounded-full border-[1.5px] border-white/70 font-extrabold text-on-primary hover:bg-white/10"
                  >
                    All timings
                  </Link>
                </div>
              </section>
            ) : isToday && later && !loading ? (
              <section aria-label="Next on another day" className="flex flex-col gap-3.5 rounded-3xl border border-line bg-white p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[0.95rem] font-bold text-ink-soft">
                      {list.length > 0
                        ? `Today's ${SHORT[kind]} is over near ${originLabel === "you" ? "you" : originLabel}.`
                        : `No ${SHORT[kind]} today near ${originLabel === "you" ? "you" : originLabel}.`}
                    </p>
                    <p className="mt-1 font-display text-[1.65rem] leading-tight font-extrabold">
                      Next {SHORT[kind]} {whenAhead(later.daysAhead, later.schedule.day_of_week)} at{" "}
                      <span className="time text-primary">{formatTime(later.schedule.start_time, locale)}</span>
                    </p>
                    <p className="mt-1.5 text-[1.05rem] font-bold">{later.church_name}</p>
                    <p className="text-[0.95rem] text-ink-soft">
                      {[
                        formatDistance(later.distance_km, locale),
                        later.schedule.language,
                        RITE_LABEL[(later.schedule.rite || later.rite) as Rite],
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2.5">
                  <a
                    href={`https://www.google.com/maps/dir/?api=1&destination=${later.lat},${later.lng}`}
                    target="_blank"
                    rel="noreferrer"
                    className="btn flex-[1_1_140px]"
                  >
                    Directions
                  </a>
                  <Link href={`/churches/${later.church_id}`} className="btn-quiet flex-[1_1_140px]">
                    All timings
                  </Link>
                </div>
              </section>
            ) : null}

            <h2 className="h-section mt-2">
              {loading
                ? "Looking…"
                : list.length
                  ? `${list.length} ${list.length === 1 ? "church" : "churches"} with ${SHORT[kind]}${isToday ? " today" : ""}`
                  : "Nothing found yet"}
            </h2>

            {list.length === 0 && !loading ? (
              <p className="card p-5 text-ink-soft">
                No church nearby has {SHORT[kind]} listed{isToday ? " for today" : ""}. Try{" "}
                <span className="font-bold text-ink">More options</span> for a wider distance or another day, or{" "}
                <Link href="/churches/new" className="link">
                  add a church
                </Link>
                .
              </p>
            ) : null}

            {list.map((r) => {
              const next = isToday ? nextToday(r) : undefined;
              const badge = next ? splitTime(formatTime(next.start_time, locale)) : null;
              const tone = KIND_TONE[kind];
              return (
                <Link key={r.id} href={`/churches/${r.id}`} className="card flex items-center gap-3.5 p-3 text-ink">
                  <span
                    className={`time flex w-[66px] flex-none flex-col items-center rounded-[14px] py-2.5 text-center ${
                      badge ? `${tone.wash} ${tone.text}` : "bg-paper text-ink-soft"
                    }`}
                  >
                    {badge ? (
                      <>
                        <span className="text-xl leading-none font-extrabold">{badge[0]}</span>
                        {badge[1] ? <span className="mt-0.5 text-xs font-extrabold">{badge[1]}</span> : null}
                      </>
                    ) : (
                      <span className="px-1 text-sm leading-tight font-extrabold">{formatDistance(r.distance_km, locale)}</span>
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    {next ? (
                      <span className={`eyebrow block ${tone.text}`}>
                        {KIND_LABEL[next.kind]} {inMinutes(minutesUntil(r, next))}
                      </span>
                    ) : null}
                    <span className="flex min-w-0 items-center gap-2">
                      <span className="truncate text-[1.05rem] font-bold">{r.name}</span>
                      <RitePill rite={r.rite} className="hidden sm:inline-flex" />
                    </span>
                    <span className="block truncate text-sm text-ink-soft">
                      {[formatDistance(r.distance_km, locale), r.address].filter(Boolean).join(" · ")}
                    </span>
                    <RitePill rite={r.rite} className="mt-1.5 sm:hidden" />
                    {r.schedules.length > 0 ? (
                      <span className="mt-2 flex flex-wrap gap-1.5">
                        {r.schedules.slice(0, 10).map((s) => {
                          const past = isToday && s.start_time < r.local_time;
                          return (
                            <span
                              key={s.id}
                              className={`time rounded-lg px-2 py-0.5 text-sm font-bold ${KIND_TONE[s.kind].wash} ${KIND_TONE[s.kind].text} ${
                                past ? "opacity-45" : ""
                              } ${next?.id === s.id ? "ring-2 ring-current" : ""}`}
                              title={past ? "Already started" : undefined}
                            >
                              {day === "" ? <span className="mr-1 font-medium">{DAYS[s.day_of_week].slice(0, 3)}</span> : null}
                              {formatTime(s.start_time, locale)}
                              {s.language ? <span className="ml-1 font-medium opacity-80">{s.language}</span> : null}
                            </span>
                          );
                        })}
                      </span>
                    ) : null}
                  </span>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--color-ink-faint)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="flex-none">
                    <path d="M9 6l6 6-6 6" />
                  </svg>
                </Link>
              );
            })}
          </div>

          <div className="min-w-0 flex-[1.6_1_420px] lg:sticky lg:top-6">
            <Map
              center={origin}
              zoom={radiusKm <= 5 ? 14 : radiusKm <= 25 ? 12 : 10}
              me={origin}
              className="h-80 lg:h-[36rem]"
              points={points}
              fit={points.length > 0}
              shareBase={site}
            />
            {points.length > 0 ? <p className="hint mt-2">Tap a church on the map for its distance and times.</p> : null}
          </div>
        </section>
      ) : (
        <section className="sheet flex flex-wrap items-center gap-4 p-5">
          <span className="flex h-12 w-12 flex-none items-center justify-center rounded-2xl bg-primary-soft text-primary">{PIN}</span>
          <p className="min-w-[220px] flex-1 text-ink-soft">
            <span className="block font-bold text-ink">See what&apos;s on near you</span>
            Use your location or search a town to see the next {SHORT[kind]} and every church around you on a map.
          </p>
          <button type="button" onClick={locate} className="btn">
            {loading ? "Finding you…" : `Find ${SHORT[kind]} near me`}
          </button>
        </section>
      )}
    </div>
  );
}
