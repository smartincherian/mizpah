"use client";

import { useState } from "react";
import { searchPlace, type GeoHit } from "./geo";

export default function PlaceSearch({
  onSelect,
  placeholder = "Search a place, area or address…",
}: {
  onSelect: (hit: GeoHit) => void;
  placeholder?: string;
}) {
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<GeoHit[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  async function run() {
    if (q.trim().length < 3) return;
    setBusy(true);
    setErr("");
    try {
      const r = await searchPlace(q.trim());
      setHits(r);
      if (r.length === 0) setErr("No places found.");
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="relative">
      <div className="flex gap-2.5">
        <label className="flex h-[52px] min-w-0 flex-1 items-center gap-2.5 rounded-2xl border border-line bg-white px-4 text-ink-soft focus-within:border-primary focus-within:shadow-[0_0_0_3px_rgba(37,99,235,0.22)]">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="M20 20l-3.5-3.5" />
          </svg>
          <span className="sr-only">Search a place</span>
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                run();
              }
            }}
            placeholder={placeholder}
            className="min-w-0 flex-1 bg-transparent text-[1.05rem] text-ink outline-none placeholder:text-ink-faint"
          />
        </label>
        <button type="button" onClick={run} disabled={busy} className="h-[52px] flex-none rounded-2xl bg-primary px-6 font-extrabold text-on-primary hover:bg-primary-strong disabled:opacity-60">
          {busy ? "…" : "Search"}
        </button>
      </div>
      {err && <p className="mt-1 text-sm text-ink-soft">{err}</p>}
      {hits.length > 0 && (
        <ul className="absolute z-20 mt-1 max-h-64 w-full overflow-auto rounded-2xl border border-line bg-white shadow-[0_8px_30px_rgba(15,30,61,0.14)]">
          {hits.map((h) => (
            <li key={`${h.lat},${h.lng},${h.label}`}>
              <button
                type="button"
                className="w-full px-4 py-2.5 text-left text-[0.95rem] hover:bg-paper"
                onClick={() => {
                  onSelect(h);
                  setHits([]);
                }}
              >
                {h.label}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
