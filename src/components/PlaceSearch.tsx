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
      <div className="flex gap-2">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              run();
            }
          }}
          placeholder={placeholder}
          className="input w-full flex-1"
        />
        <button type="button" onClick={run} disabled={busy} className="btn-quiet">
          {busy ? "…" : "Search"}
        </button>
      </div>
      {err && <p className="mt-1 text-sm text-ink-soft">{err}</p>}
      {hits.length > 0 && (
        <ul className="absolute z-20 mt-1 max-h-64 w-full overflow-auto rounded-xl bg-white shadow-[0_8px_30px_rgba(20,33,61,0.14)] ring-1 ring-line">
          {hits.map((h) => (
            <li key={`${h.lat},${h.lng},${h.label}`}>
              <button
                type="button"
                className="w-full px-3 py-2 text-left text-sm hover:bg-paper"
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
