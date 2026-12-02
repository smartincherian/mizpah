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

function CommonFields({ initial, churchRite }: { initial?: Partial<ScheduleInit>; churchRite: Rite }) {
  return (
    <>
      <fieldset>
        <legend className="label mb-2">What is it?</legend>
        <div className="flex flex-wrap gap-2">
          {KINDS.map((k) => (
            <label key={k} className="toggle cursor-pointer has-[:checked]:bg-ink has-[:checked]:text-white has-[:checked]:ring-ink">
              <input type="radio" name="kind" value={k} defaultChecked={(initial?.kind ?? "mass") === k} className="sr-only" />
              <span className={`mr-2 inline-block h-2 w-2 rounded-full ${KIND_TONE[k].dot}`} aria-hidden="true" />
              {KIND_LABEL[k]}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <label className="space-y-1.5">
          <span className="label">Starts</span>
          <input type="time" name="start_time" required defaultValue={initial?.start_time} className="input w-full" />
        </label>
        <label className="space-y-1.5">
          <span className="label">Ends <span className="font-normal text-ink-soft">(optional)</span></span>
          <input type="time" name="end_time" defaultValue={initial?.end_time} className="input w-full" />
        </label>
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

export function AddScheduleForm({ churchId, churchRite }: { churchId: number; churchRite: Rite }) {
  const [state, action] = useActionState(addSchedules, undefined);
  const [days, setDays] = useState<number[]>([0]);
  const toggle = (d: number) => setDays((cur) => (cur.includes(d) ? cur.filter((x) => x !== d) : [...cur, d]));

  return (
    <form action={action} className="space-y-5">
      <input type="hidden" name="church_id" value={churchId} />
      <CommonFields churchRite={churchRite} />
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
          <button type="button" className="link text-ink-soft" onClick={() => setDays([0, 1, 2, 3, 4, 5, 6])}>
            Every day
          </button>
          <button type="button" className="link text-ink-soft" onClick={() => setDays([1, 2, 3, 4, 5])}>
            Weekdays
          </button>
          <button type="button" className="link text-ink-soft" onClick={() => setDays([])}>
            Clear
          </button>
        </div>
      </fieldset>
      <FormMessage state={state} />
      <SubmitButton>Add time</SubmitButton>
    </form>
  );
}

export function CorrectScheduleForm({ schedule, churchRite }: { schedule: ScheduleInit; churchRite: Rite }) {
  const [state, action] = useActionState(submitScheduleCorrection, undefined);
  const [deleting, setDeleting] = useState(false);
  if (state?.ok) return <FormMessage state={state} />;

  return (
    <form action={action} className="space-y-5">
      <input type="hidden" name="schedule_id" value={schedule.id} />
      <input type="hidden" name="action" value={deleting ? "delete" : "update"} />
      <label className="flex items-start gap-2.5 rounded-xl bg-paper p-3 text-[0.95rem]">
        <input type="checkbox" className="mt-1 h-4 w-4 accent-[var(--season)]" checked={deleting} onChange={(e) => setDeleting(e.target.checked)} />
        <span>This no longer happens. Ask a reviewer to remove it.</span>
      </label>
      {!deleting && (
        <>
          <CommonFields initial={schedule} churchRite={churchRite} />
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
        <span className="label">What&apos;s wrong, and how do you know?</span>
        <span className="hint block">A reviewer reads this before approving.</span>
        <textarea
          name="reason"
          required
          rows={3}
          className="input w-full"
          placeholder="The newsletter says Saturday Confession is now 5 to 6 PM."
        />
      </label>
      <FormMessage state={state} />
      <SubmitButton>Send for review</SubmitButton>
    </form>
  );
}
