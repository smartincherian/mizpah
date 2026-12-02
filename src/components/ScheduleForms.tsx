"use client";

import { useActionState, useState } from "react";
import { addSchedules, submitScheduleCorrection } from "@/lib/actions";
import { DAYS, KINDS, KIND_LABEL, KIND_TONE, RITES, type Kind, type Rite } from "@/lib/constants";
import { FormMessage, SubmitButton } from "./FormBits";

type ScheduleInit = {
  id: number;
  kind: Kind;
  day_of_week: number;
  start_time: string;
  end_time: string;
  language: string;
  notes: string;
  rite: Rite | "";
};

const MINUTES = Array.from({ length: 12 }, (_, i) => String(i * 5).padStart(2, "0"));

/** "6 AM" / "06" / "18 Uhr"…, following the viewer's locale. */
function hourLabel(h: number, locale: string) {
  try {
    return new Intl.DateTimeFormat(locale, { hour: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(2000, 0, 1, h)));
  } catch {
    return String(h).padStart(2, "0");
  }
}

/**
 * Hour and minute dropdowns, sent as one "HH:MM" value. Minutes start at 00 and
 * go back to 00 whenever the hour changes, so picking "6 AM" is enough for 6:00.
 */
function TimeField({
  name,
  label,
  optional = false,
  initial,
  locale,
}: {
  name: string;
  label: string;
  optional?: boolean;
  initial?: string;
  locale: string;
}) {
  const [hour, setHour] = useState(initial ? initial.slice(0, 2) : "");
  const [minute, setMinute] = useState(initial ? initial.slice(3, 5) : "00");
  const minutes = MINUTES.includes(minute) ? MINUTES : [...MINUTES, minute].sort();
  return (
    <fieldset className="min-w-0 space-y-1.5">
      <legend className="label mb-1.5">
        {label} {optional && <span className="font-normal text-ink-soft">(optional)</span>}
      </legend>
      <input type="hidden" name={name} value={hour ? `${hour}:${minute}` : ""} />
      <div className="flex gap-1.5">
        <select
          aria-label={`${label}: hour`}
          required={!optional}
          value={hour}
          onChange={(e) => {
            setHour(e.target.value);
            setMinute("00");
          }}
          className="input min-w-0 flex-[3] px-3"
        >
          <option value="">{optional ? "None" : "Hour"}</option>
          {Array.from({ length: 24 }, (_, h) => (
            <option key={h} value={String(h).padStart(2, "0")}>
              {hourLabel(h, locale)}
            </option>
          ))}
        </select>
        <select
          aria-label={`${label}: minutes`}
          value={minute}
          disabled={!hour}
          onChange={(e) => setMinute(e.target.value)}
          className="input time min-w-0 flex-[2] px-3 disabled:opacity-60"
        >
          {minutes.map((m) => (
            <option key={m} value={m}>
              :{m}
            </option>
          ))}
        </select>
      </div>
    </fieldset>
  );
}

function CommonFields({
  initial,
  churchRite,
  locale,
}: {
  initial?: Partial<ScheduleInit>;
  churchRite: Rite;
  locale: string;
}) {
  return (
    <>
      <fieldset>
        <legend className="label mb-2">What is it?</legend>
        <div className="flex flex-wrap gap-2">
          {KINDS.map((k) => (
            <label key={k} className="toggle group cursor-pointer">
              <input type="radio" name="kind" value={k} defaultChecked={(initial?.kind ?? "mass") === k} className="sr-only" />
              <span className={`inline-block h-2 w-2 rounded-full ${KIND_TONE[k].dot} group-has-[:checked]:bg-white`} aria-hidden="true" />
              {KIND_LABEL[k]}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="grid gap-4 sm:grid-cols-2">
        <TimeField name="start_time" label="Starts" initial={initial?.start_time} locale={locale} />
        <TimeField name="end_time" label="Ends" optional initial={initial?.end_time} locale={locale} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="space-y-1.5">
          <span className="label">Language</span>
          <input name="language" defaultValue={initial?.language} placeholder="English" className="input w-full" />
        </label>
        <label className="space-y-1.5">
          <span className="label">Rite</span>
          <select name="rite" defaultValue={initial?.rite ?? ""} className="input w-full">
            <option value="">Same as church</option>
            {RITES.filter(([v]) => v !== churchRite).map(([v, label]) => (
              <option key={v} value={v}>{label}</option>
            ))}
          </select>
        </label>
      </div>
      <label className="block space-y-1.5">
        <span className="label">Notes <span className="font-normal text-ink-soft">(optional)</span></span>
        <input name="notes" defaultValue={initial?.notes} placeholder="Children's Mass, Holy Hour, first Friday only…" className="input w-full" />
      </label>
    </>
  );
}

export function AddScheduleForm({ churchId, churchRite, locale }: { churchId: number; churchRite: Rite; locale: string }) {
  const [state, action] = useActionState(addSchedules, undefined);
  const [days, setDays] = useState<number[]>([0]);
  const toggle = (d: number) => setDays((cur) => (cur.includes(d) ? cur.filter((x) => x !== d) : [...cur, d]));

  return (
    <form action={action} className="space-y-5">
      <input type="hidden" name="church_id" value={churchId} />
      <CommonFields churchRite={churchRite} locale={locale} />
      <fieldset>
        <legend className="label mb-2">On which days?</legend>
        {/* Day selection lives only in state (not native checkboxes) so React's
            post-submit form reset can't desync what's shown from what's sent. */}
        {days.map((d) => (
          <input key={d} type="hidden" name="days" value={d} />
        ))}
        <div className="flex flex-wrap gap-1.5">
          {DAYS.map((d, i) => (
            <button key={d} type="button" aria-pressed={days.includes(i)} onClick={() => toggle(i)} className="toggle min-w-14 justify-center">
              {d.slice(0, 3)}
            </button>
          ))}
        </div>
        <div className="mt-2 flex gap-4 text-sm">
          <button type="button" className="link" onClick={() => setDays([0, 1, 2, 3, 4, 5, 6])}>
            Every day
          </button>
          <button type="button" className="link" onClick={() => setDays([1, 2, 3, 4, 5])}>
            Weekdays
          </button>
          <button type="button" className="link" onClick={() => setDays([])}>
            Clear
          </button>
        </div>
      </fieldset>
      <FormMessage state={state} />
      <SubmitButton>Add time</SubmitButton>
    </form>
  );
}

export function CorrectScheduleForm({
  schedule,
  churchRite,
  locale,
  admin = false,
}: {
  schedule: ScheduleInit;
  churchRite: Rite;
  locale: string;
  /** An admin's correction is saved straight away, so the reason is optional. */
  admin?: boolean;
}) {
  const [state, action] = useActionState(submitScheduleCorrection, undefined);
  const [deleting, setDeleting] = useState(false);
  if (state?.ok) return <FormMessage state={state} />;

  return (
    <form action={action} className="space-y-5">
      <input type="hidden" name="schedule_id" value={schedule.id} />
      <input type="hidden" name="action" value={deleting ? "delete" : "update"} />
      <label className="flex items-start gap-2.5 rounded-2xl border border-line bg-paper p-3.5 text-[0.95rem]">
        <input type="checkbox" className="mt-1 h-4 w-4 accent-primary" checked={deleting} onChange={(e) => setDeleting(e.target.checked)} />
        <span>{admin ? "This no longer happens. Remove it." : "This no longer happens. Ask a reviewer to remove it."}</span>
      </label>
      {!deleting && (
        <>
          <CommonFields initial={schedule} churchRite={churchRite} locale={locale} />
          <label className="block space-y-1.5">
            <span className="label">Day</span>
            <select name="day_of_week" defaultValue={schedule.day_of_week} className="input">
              {DAYS.map((d, i) => (
                <option key={d} value={i}>{d}</option>
              ))}
            </select>
          </label>
        </>
      )}
      <label className="block space-y-1.5">
        <span className="label">{admin ? "Note (optional)" : <>What&apos;s wrong, and how do you know?</>}</span>
        <span className="hint block">{admin ? "Kept with the change history." : "A reviewer reads this before approving."}</span>
        <textarea
          name="reason"
          required={!admin}
          rows={3}
          className="input w-full"
          placeholder="The newsletter says Saturday Confession is now 5 to 6 PM."
        />
      </label>
      <FormMessage state={state} />
      <SubmitButton>{admin ? (deleting ? "Remove time" : "Save changes") : "Send for review"}</SubmitButton>
    </form>
  );
}
