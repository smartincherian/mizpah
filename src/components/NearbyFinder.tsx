"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import Map, { type MapPoint } from "./Map";
import PlaceSearch from "./PlaceSearch";
import { getBrowserLocation } from "./geo";
import {
  DAYS,
  KINDS,
  KIND_TONE,
  RITES,
  RITE_LABEL,
  formatDistance,
  formatTime,
  usesMiles,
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

export default function NearbyFinder({ locale, site }: { locale: string; site: string }) {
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

  return (
    <div className="space-y-8">
      <section className="max-w-3xl">
        {soonest ? (
          <div>
            <h1 className="text-lg text-ink-soft">
              Next {SHORT[soonest.s.kind]} near {originLabel}
            </h1>
            <p className="h-display time mt-1 text-6xl sm:text-8xl" style={{ color: "var(--season)" }}>
              {formatTime(soonest.s.start_time, locale)}
            </p>
            <p className="mt-2 text-xl">
              at{" "}
              <Link href={`/churches/${soonest.r.id}`} className="font-semibold underline decoration-2 underline-offset-4">
                {soonest.r.name}
              </Link>
              , {away(soonest.r.distance_km)}
            </p>
          </div>
        ) : (
          <h1 className="h-display text-5xl sm:text-7xl">Where&apos;s the next {SHORT[kind]}?</h1>
        )}
      </section>

      <section className="max-w-xl space-y-4" aria-label="Search">
        <div className="grid grid-cols-3 gap-1 rounded-2xl bg-white p-1 ring-1 ring-line" role="group" aria-label="What are you looking for">
          {KINDS.map((k) => (
            <button
              key={k}
              aria-pressed={kind === k}
              onClick={() => search({ ...filters, kind: k })}
              className="rounded-xl px-2 py-2.5 font-semibold text-ink-soft transition-colors aria-pressed:bg-ink aria-pressed:text-white"
            >
              {SHORT[k]}
            </button>
          ))}
        </div>

        <button onClick={locate} className="btn w-full py-4 text-lg">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true">
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
          </svg>
          {loading && !results ? "Finding you…" : `Find ${SHORT[kind]} near me`}
        </button>

        <PlaceSearch
          placeholder="or type a town or address"
          onSelect={(h) => {
            setOriginLabel(h.label.split(",")[0]);
            search({ ...filters, origin: [h.lat, h.lng] });
          }}
        />

        <details className="group text-[0.95rem]">
          <summary className="cursor-pointer list-none text-ink-soft hover:text-ink">
            <span className="link">More options</span>
          </summary>
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            <label className="space-y-1">
              <span className="label block">When</span>
              <select value={day} onChange={(e) => search({ ...filters, day: e.target.value })} className="input w-full py-1.5">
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
                className="input w-full py-1.5"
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
                className="input w-full py-1.5"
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

        {error ? (
          <p role="alert" className="font-medium text-[#A4161A]">
            {error}
          </p>
        ) : null}
      </section>

      {origin ? (
        <section className="grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]" aria-live="polite">
          <div className="order-2 lg:order-1">
            <h2 className="h-section border-b border-line pb-3">
              {loading
                ? "Looking…"
                : results?.length
                  ? `${results.length} ${results.length === 1 ? "church" : "churches"} with ${SHORT[kind]}${isToday ? " today" : ""}`
                  : "Nothing found yet"}
            </h2>

            {results?.length === 0 && !loading ? (
              <p className="py-6 text-ink-soft">
                No church nearby has {SHORT[kind]} listed{isToday ? " for today" : ""}. Try{" "}
                <span className="font-semibold">More options</span> for a wider distance or another day, or{" "}
                <Link href="/churches/new" className="link font-semibold text-ink">
                  add a church
                </Link>
                .
              </p>
            ) : null}

            <ul className="divide-y divide-line">
              {results?.map((r) => {
                const next = isToday ? nextToday(r) : undefined;
                return (
                  <li key={r.id} className="py-5">
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <Link href={`/churches/${r.id}`} className="font-display text-xl font-bold leading-snug hover:underline">
                          {r.name}
                        </Link>
                        <p className="truncate text-[0.95rem] text-ink-soft">{r.address}</p>
                        {r.rite !== "latin" ? <p className="text-sm text-ink-soft">{RITE_LABEL[r.rite]}</p> : null}
                      </div>
                      <p className="time shrink-0 font-semibold">{formatDistance(r.distance_km, locale)}</p>
                    </div>
                    {r.schedules.length > 0 ? (
                      <ul className="mt-3 flex flex-wrap gap-1.5">
                        {r.schedules.slice(0, 14).map((s) => {
                          const past = isToday && s.start_time < r.local_time;
                          return (
                            <li
                              key={s.id}
                              className={`time rounded-lg px-2.5 py-1 text-[0.95rem] ${KIND_TONE[s.kind].wash} ${KIND_TONE[s.kind].text} ${
                                past ? "opacity-45" : ""
                              } ${next?.id === s.id ? "font-bold ring-2 ring-season" : ""}`}
                              title={past ? "Already started" : undefined}
                            >
                              {day === "" ? <span className="mr-1 font-medium">{DAYS[s.day_of_week].slice(0, 3)}</span> : null}
                              {formatTime(s.start_time, locale)}
                              {s.language ? <span className="ml-1 opacity-75">{s.language}</span> : null}
                            </li>
                          );
                        })}
                      </ul>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="order-1 lg:order-2">
            <div className="lg:sticky lg:top-6">
              <Map
                center={origin}
                zoom={radiusKm <= 5 ? 14 : radiusKm <= 25 ? 12 : 10}
                me={origin}
                className="h-80 lg:h-[34rem]"
                points={points}
                fit={points.length > 0}
                shareBase={site}
              />
              {points.length > 0 ? <p className="hint mt-2">Tap a church on the map for its distance and times.</p> : null}
            </div>
          </div>
        </section>
      ) : null}
    </div>
  );
}
