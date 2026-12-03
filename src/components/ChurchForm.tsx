"use client";

import Link from "next/link";
import { useActionState, useId, useRef, useState } from "react";
import Map from "./Map";
import PlaceSearch from "./PlaceSearch";
import { getBrowserLocation } from "./geo";
import { FormMessage, SubmitButton } from "./FormBits";
import type { FormState } from "@/lib/actions";
import { RITES, isRite, type Rite } from "@/lib/constants";
import { knownDioceses } from "@/lib/dioceses";

type Initial = {
  id?: number;
  name?: string;
  address?: string;
  city?: string;
  lat?: number;
  lng?: number;
  phone?: string;
  website?: string;
  rite?: string;
  diocese?: string;
};

export default function ChurchForm({
  action,
  initial = {},
  mode,
  dioceses = [],
  admin = false,
}: {
  action: (s: FormState, fd: FormData) => Promise<FormState>;
  initial?: Initial;
  mode: "create" | "correct";
  /** Dioceses already entered, offered as suggestions. */
  dioceses?: string[];
  /** An admin's correction is saved straight away, so the reason is optional. */
  admin?: boolean;
}) {
  const [state, formAction] = useActionState(action, undefined);
  const dioceseListId = useId();
  const start: [number, number] | null =
    initial.lat !== undefined && initial.lng !== undefined ? [initial.lat, initial.lng] : null;
  const [picked, setPicked] = useState<[number, number] | null>(start);
  const [center, setCenter] = useState<[number, number]>(start ?? [20, 0]);
  const [zoom, setZoom] = useState(start ? 16 : 2);
  const [name, setName] = useState(initial.name ?? "");
  const [address, setAddress] = useState(initial.address ?? "");
  const [city, setCity] = useState(initial.city ?? "");
  const [phone, setPhone] = useState(initial.phone ?? "");
  const [website, setWebsite] = useState(initial.website ?? "");
  const startRite: Rite = initial.rite && isRite(initial.rite) ? initial.rite : "latin";
  const [rite, setRite] = useState<Rite>(startRite);
  const [diocese, setDiocese] = useState(initial.diocese ?? "");
  const [dioceseOptions, setDioceseOptions] = useState<string[]>(() => merge(knownDioceses(startRite), dioceses));
  const [dioceseNote, setDioceseNote] = useState("");
  // Once someone types or picks a diocese themselves, stop overwriting it.
  const dioceseTouched = useRef(Boolean(initial.diocese));
  const [locErr, setLocErr] = useState("");

  /** Refresh the diocese list for the rite, and suggest one from nearby same-rite churches. */
  async function refreshDiocese(r: Rite, pin: [number, number] | null) {
    setDioceseOptions(merge(knownDioceses(r), []));
    const q = new URLSearchParams({ rite: r });
    if (pin) {
      q.set("lat", String(pin[0]));
      q.set("lng", String(pin[1]));
    }
    try {
      const res = await fetch(`/api/diocese-suggest?${q}`);
      if (!res.ok) return;
      const data = (await res.json()) as { options: string[]; suggestion: { diocese: string; churches: number } | null };
      setDioceseOptions(data.options);
      if (data.suggestion && !dioceseTouched.current) {
        setDiocese(data.suggestion.diocese);
        const n = data.suggestion.churches;
        setDioceseNote(`Suggested because ${n === 1 ? "a nearby church of this rite is" : `${n} nearby churches of this rite are`} in it. Change it if it's wrong.`);
      } else if (!dioceseTouched.current) {
        setDioceseNote("");
      }
    } catch {
      /* suggestions are optional */
    }
  }

  function placePin(p: [number, number], zoomTo?: number) {
    setPicked(p);
    if (zoomTo) {
      setCenter(p);
      setZoom(zoomTo);
    }
    refreshDiocese(rite, p);
  }
  const [deleting, setDeleting] = useState(false);

  if (state?.ok) {
    return <FormMessage state={state} />;
  }

  return (
    <form action={formAction} className="space-y-6">
      {initial.id && <input type="hidden" name="church_id" value={initial.id} />}
      <input type="hidden" name="action" value={deleting ? "delete" : "update"} />

      {mode === "correct" && (
        <label className="flex items-start gap-2.5 rounded-2xl border border-line bg-paper p-3.5 text-[0.95rem]">
          <input type="checkbox" className="mt-1 h-4 w-4 accent-primary" checked={deleting} onChange={(e) => setDeleting(e.target.checked)} />
          <span>{admin ? "This church has closed or is listed twice. Remove it." : "This church has closed or is listed twice. Ask a reviewer to remove it."}</span>
        </label>
      )}

      {!deleting && (
        <>
          {mode === "create" && (
            <MapsLinkBox
              onPlace={(p) => {
                if (p.name) setName(p.name);
                if (p.address) setAddress(p.address);
                if (p.city) setCity(p.city);
                if (p.phone) setPhone(p.phone);
                if (p.website) setWebsite(p.website);
                placePin([p.lat, p.lng], 17);
              }}
            />
          )}
          <Field label="Church name">
            <input name="name" required value={name} onChange={(e) => setName(e.target.value)} className="input w-full" placeholder="St. Joseph's Church" />
          </Field>
          <Field label="Rite" hint="Most parishes are Latin (Roman). Eastern Catholic parishes, like Syro-Malabar or Maronite, should pick theirs.">
            <select
              name="rite"
              value={rite}
              onChange={(e) => {
                const r = e.target.value as Rite;
                setRite(r);
                // A diocese belongs to one rite, so a suggested one no longer fits.
                const otherRites = RITES.some(([v]) => v !== r && knownDioceses(v).includes(diocese)) && !knownDioceses(r).includes(diocese);
                if (!dioceseTouched.current || otherRites) {
                  dioceseTouched.current = false;
                  setDiocese("");
                  setDioceseNote("");
                }
                refreshDiocese(r, picked);
              }}
              className="input w-full"
            >
              {RITES.map(([v, label]) => (
                <option key={v} value={v}>{label}</option>
              ))}
            </select>
          </Field>

          <div className="space-y-2">
            <span className="label">Where is it?</span>
            <div className="flex flex-col gap-2 sm:flex-row">
              <button
                type="button"
                className="btn-quiet whitespace-nowrap"
                onClick={async () => {
                  setLocErr("");
                  try {
                    const p = await getBrowserLocation({ precise: true });
                    placePin(p, 17);
                  } catch (e) {
                    setLocErr((e as Error).message);
                  }
                }}
              >
                I&apos;m at the church now
              </button>
              <div className="flex-1">
                <PlaceSearch
                  placeholder="Find the church or area…"
                  onSelect={(h) => {
                    placePin([h.lat, h.lng], 17);
                    if (!address) setAddress(h.label);
                  }}
                />
              </div>
            </div>
            {locErr && <p className="hint">{locErr}</p>}
            <Map
              center={center}
              zoom={zoom}
              picked={picked}
              onPick={(lat, lng) => placePin([lat, lng])}
            />
            <p className="hint">
              {picked ? "Pin placed. Tap the map again to move it onto the church building." : "Tap the map to drop a pin on the church building."}
            </p>
            <input type="hidden" name="lat" value={picked?.[0] ?? ""} />
            <input type="hidden" name="lng" value={picked?.[1] ?? ""} />
          </div>

          <Field
            label="Diocese (optional)"
            hint={dioceseNote || "Pick from the list for this rite, or type it if it isn't there."}
          >
            <input
              name="diocese"
              value={diocese}
              onChange={(e) => {
                dioceseTouched.current = true;
                setDiocese(e.target.value);
                setDioceseNote("");
              }}
              list={dioceseListId}
              className="input w-full"
              autoComplete="off"
              placeholder={knownDioceses(rite)[0] ? `e.g. ${knownDioceses(rite)[0]}` : ""}
            />
            <datalist id={dioceseListId}>
              {dioceseOptions.map((d) => (
                <option key={d} value={d} />
              ))}
            </datalist>
          </Field>

          <Field label="Address">
            <input
              name="address"
              required
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="input w-full"
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Town or city">
              <input name="city" value={city} onChange={(e) => setCity(e.target.value)} className="input w-full" />
            </Field>
            <Field label="Phone (optional)">
              <input name="phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className="input w-full" />
            </Field>
            <Field label="Website (optional)">
              <input name="website" type="url" value={website} onChange={(e) => setWebsite(e.target.value)} className="input w-full" placeholder="https://" />
            </Field>
          </div>
        </>
      )}

      {mode === "correct" && (
        <Field
          label={admin ? "Note (optional)" : "What's wrong, and how do you know?"}
          hint={admin ? "Kept with the change history." : "A reviewer reads this before approving."}
        >
          <textarea
            name="reason"
            required={!admin}
            rows={3}
            className="input w-full"
            placeholder="The parish office gave me the new phone number on Sunday."
          />
        </Field>
      )}

      <FormMessage state={state} />
      <SubmitButton>{mode === "create" ? "Add church" : admin ? (deleting ? "Remove church" : "Save changes") : "Send for review"}</SubmitButton>
    </form>
  );
}

type Place = { name: string; lat: number; lng: number; address: string; city: string; phone: string; website: string };

/**
 * "Paste a Google Maps link": fills in the name, pin, address and town.
 * Runs as soon as a link is pasted, or on the button.
 */
function MapsLinkBox({ onPlace }: { onPlace: (p: Place) => void }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [existing, setExisting] = useState<{ id: number; name: string; meters: number }[]>([]);

  async function run(value: string) {
    if (!/https?:\/\//.test(value)) {
      setMsg({ ok: false, text: "Paste a Google Maps link, like https://maps.app.goo.gl/…" });
      return;
    }
    setBusy(true);
    setMsg(null);
    setExisting([]);
    try {
      const res = await fetch("/api/place-from-link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: value }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Couldn't read that link.");
      onPlace(data.place);
      setExisting(data.existing ?? []);
      const missing = [!data.place.name && "name", !data.place.phone && "phone", !data.place.website && "website"].filter(Boolean);
      setMsg({
        ok: true,
        text: missing.length
          ? `Filled in from Google Maps. Check the details below, and add the ${new Intl.ListFormat("en").format(missing as string[])} if you know ${missing.length > 1 ? "them" : "it"}.`
          : "Filled in from Google Maps. Check the details below.",
      });
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2.5 rounded-[18px] border border-line bg-paper p-4">
      <label className="block space-y-1.5">
        <span className="label">Have a Google Maps link?</span>
        <span className="hint block">In Google Maps, open the church, tap Share, copy the link and paste it here. We&apos;ll fill in the rest.</span>
        <span className="flex gap-2.5">
          <input
            type="url"
            inputMode="url"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onPaste={(e) => {
              const pasted = e.clipboardData.getData("text");
              if (/https?:\/\//.test(pasted)) {
                e.preventDefault();
                setText(pasted.trim());
                run(pasted);
              }
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                run(text);
              }
            }}
            placeholder="https://maps.app.goo.gl/…"
            className="input min-w-0 flex-1 bg-white"
          />
          <button type="button" onClick={() => run(text)} disabled={busy || !text.trim()} className="btn flex-none rounded-2xl">
            {busy ? "Reading…" : "Fill in"}
          </button>
        </span>
      </label>
      {msg && (
        <p role={msg.ok ? "status" : "alert"} className={`text-[0.95rem] font-bold ${msg.ok ? "text-live" : "text-danger"}`}>
          {msg.text}
        </p>
      )}
      {existing.length > 0 && (
        <p role="alert" className="rounded-2xl border border-adoration-dot/50 bg-adoration-wash px-4 py-3 text-[0.95rem] text-adoration">
          <span className="font-extrabold">Already listed? </span>
          {existing.map((c, i) => (
            <span key={c.id}>
              {i > 0 && ", "}
              <Link href={`/churches/${c.id}`} className="font-extrabold underline">{c.name}</Link> is {c.meters} m away
            </span>
          ))}
          . Add times there instead if it&apos;s the same church.
        </p>
      )}
    </div>
  );
}

/** Lists joined without case-insensitive duplicates, keeping order. */
function merge(...lists: string[][]) {
  const seen = new Set<string>();
  return lists.flat().filter((n) => {
    const k = n.toLowerCase();
    return seen.has(k) ? false : (seen.add(k), true);
  });
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="label">{label}</span>
      {hint && <span className="hint block">{hint}</span>}
      {children}
    </label>
  );
}
