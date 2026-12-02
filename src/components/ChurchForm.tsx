"use client";

import { useActionState, useId, useState } from "react";
import Map from "./Map";
import PlaceSearch from "./PlaceSearch";
import { getBrowserLocation } from "./geo";
import { FormMessage, SubmitButton } from "./FormBits";
import type { FormState } from "@/lib/actions";
import { RITES } from "@/lib/constants";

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
}: {
  action: (s: FormState, fd: FormData) => Promise<FormState>;
  initial?: Initial;
  mode: "create" | "correct";
  /** Dioceses already entered, offered as suggestions. */
  dioceses?: string[];
}) {
  const [state, formAction] = useActionState(action, undefined);
  const dioceseListId = useId();
  const start: [number, number] | null =
    initial.lat !== undefined && initial.lng !== undefined ? [initial.lat, initial.lng] : null;
  const [picked, setPicked] = useState<[number, number] | null>(start);
  const [center, setCenter] = useState<[number, number]>(start ?? [20, 0]);
  const [zoom, setZoom] = useState(start ? 16 : 2);
  const [address, setAddress] = useState(initial.address ?? "");
  const [locErr, setLocErr] = useState("");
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
          <span>This church has closed or is listed twice. Ask a reviewer to remove it.</span>
        </label>
      )}

      {!deleting && (
        <>
          <Field label="Church name">
            <input name="name" required defaultValue={initial.name} className="input w-full" placeholder="St. Joseph's Church" />
          </Field>
          <Field label="Rite" hint="Most parishes are Latin (Roman). Eastern Catholic parishes, like Syro-Malabar or Maronite, should pick theirs.">
            <select name="rite" defaultValue={initial.rite ?? "latin"} className="input w-full">
              {RITES.map(([v, label]) => (
                <option key={v} value={v}>{label}</option>
              ))}
            </select>
          </Field>

          <Field label="Diocese (optional)" hint="For example, Archdiocese of Verapoly. Pick it from the suggestions if it's there.">
            <input name="diocese" defaultValue={initial.diocese} list={dioceseListId} className="input w-full" autoComplete="off" />
            <datalist id={dioceseListId}>
              {dioceses.map((d) => (
                <option key={d} value={d} />
              ))}
            </datalist>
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
                    const p = await getBrowserLocation();
                    setPicked(p);
                    setCenter(p);
                    setZoom(17);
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
                    setPicked([h.lat, h.lng]);
                    setCenter([h.lat, h.lng]);
                    setZoom(17);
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
              onPick={(lat, lng) => setPicked([lat, lng])}
            />
            <p className="hint">
              {picked ? "Pin placed. Tap the map again to move it onto the church building." : "Tap the map to drop a pin on the church building."}
            </p>
            <input type="hidden" name="lat" value={picked?.[0] ?? ""} />
            <input type="hidden" name="lng" value={picked?.[1] ?? ""} />
          </div>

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
              <input name="city" defaultValue={initial.city} className="input w-full" />
            </Field>
            <Field label="Phone (optional)">
              <input name="phone" defaultValue={initial.phone} className="input w-full" />
            </Field>
            <Field label="Website (optional)">
              <input name="website" defaultValue={initial.website} className="input w-full" />
            </Field>
          </div>
        </>
      )}

      {mode === "correct" && (
        <Field label="What's wrong, and how do you know?" hint="A reviewer reads this before approving.">
          <textarea
            name="reason"
            required
            rows={3}
            className="input w-full"
            placeholder="The parish office gave me the new phone number on Sunday."
          />
        </Field>
      )}

      <FormMessage state={state} />
      <SubmitButton>{mode === "create" ? "Add church" : "Send for review"}</SubmitButton>
    </form>
  );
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
