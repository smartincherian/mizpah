import Link from "next/link";
import { notFound } from "next/navigation";
import { CorrectScheduleForm } from "@/components/ScheduleForms";
import { requireUser } from "@/lib/auth";
import { isStaff } from "@/lib/roles";
import { getChurch, getSchedule } from "@/lib/data";
import { DAYS, KIND_LABEL, formatTime } from "@/lib/constants";
import { getLocale } from "@/lib/locale";

export const metadata = { title: "Correct a time" };

export default async function CorrectSchedulePage({ params }: PageProps<"/schedules/[id]/correct">) {
  const id = Number((await params).id);
  const [user, s, locale] = await Promise.all([requireUser(`/schedules/${id}/correct`), getSchedule(id), getLocale()]);
  if (!s) notFound();
  const church = (await getChurch(s.church_id))!;
  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <nav aria-label="Breadcrumb" className="text-sm text-ink-soft">
        <Link href={`/churches/${church.id}`} className="font-bold text-primary hover:underline">{church.name}</Link> / {isStaff(user.role) ? "Edit a time" : "Correct a time"}
      </nav>
      <h1 className="h-display text-[clamp(34px,5vw,48px)]">{isStaff(user.role) ? "Edit a time" : "Correct a time"}</h1>
      <p className="card px-4 py-3 text-lg">
        Listed now: {KIND_LABEL[s.kind]} on {DAYS[s.day_of_week]} at{" "}
        <span className="time font-semibold">
          {formatTime(s.start_time, locale)}
          {s.end_time && `–${formatTime(s.end_time, locale)}`}
        </span>
      </p>
      <div className="sheet p-5 sm:p-7">
        <CorrectScheduleForm schedule={s} churchRite={church.rite} locale={locale} admin={isStaff(user.role)} />
      </div>
    </div>
  );
}
