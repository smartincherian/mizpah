import Link from "next/link";
import { notFound } from "next/navigation";
import { CorrectScheduleForm } from "@/components/ScheduleForms";
import { requireUser } from "@/lib/auth";
import { getChurch, getSchedule } from "@/lib/data";
import { DAYS, KIND_LABEL, formatTime } from "@/lib/constants";
import { getLocale } from "@/lib/locale";

export const metadata = { title: "Correct a time" };

export default async function CorrectSchedulePage({ params }: PageProps<"/schedules/[id]/correct">) {
  const id = Number((await params).id);
  const [, s, locale] = await Promise.all([requireUser(`/schedules/${id}/correct`), getSchedule(id), getLocale()]);
  if (!s) notFound();
  const church = (await getChurch(s.church_id))!;
  return (
    <div className="max-w-2xl space-y-6">
      <Link href={`/churches/${church.id}`} className="link text-ink-soft">Back to {church.name}</Link>
      <h1 className="h-display text-5xl">Correct a time</h1>
      <p className="text-lg">
        Listed now: {KIND_LABEL[s.kind]} on {DAYS[s.day_of_week]} at{" "}
        <span className="time font-semibold">
          {formatTime(s.start_time, locale)}
          {s.end_time && `–${formatTime(s.end_time, locale)}`}
        </span>
      </p>
      <CorrectScheduleForm schedule={s} churchRite={church.rite} />
    </div>
  );
}
