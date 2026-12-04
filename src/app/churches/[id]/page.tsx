import Link from "next/link";
import { notFound } from "next/navigation";
import DistanceFromYou from "@/components/DistanceFromYou";
import Map from "@/components/Map";
import { RitePill } from "@/components/RitePill";
import { ShareLinks } from "@/components/ShareLinks";
import { AddScheduleForm } from "@/components/ScheduleForms";
import { getCurrentUser } from "@/lib/auth";
import { isStaff } from "@/lib/roles";
import { getChurch, getSchedulesForChurch, getUsernameById, type Schedule } from "@/lib/data";
import { DAYS, KINDS, KIND_LABEL, KIND_TONE, RITE_LABEL, formatTime, nextAfterToday, whenAhead } from "@/lib/constants";
import { getLocale } from "@/lib/locale";
import { siteOrigin } from "@/lib/site";
import { nowIn } from "@/lib/tz";

export async function generateMetadata({ params }: PageProps<"/churches/[id]">) {
  const c = await getChurch(Number((await params).id));
  return { title: c ? c.name : "Church" };
}

function cityOf(tz: string) {
  return tz.split("/").pop()?.replace(/_/g, " ") ?? tz;
}

export default async function ChurchPage({ params }: PageProps<"/churches/[id]">) {
  const id = Number((await params).id);
  // Everything except "added by" only needs the id, so load it all at once.
  const [church, schedules, user, locale, site] = await Promise.all([
    getChurch(id),
    getSchedulesForChurch(id),
    getCurrentUser(),
    getLocale(),
    siteOrigin(),
  ]);
  if (!church) notFound();
  const addedBy = user && church.created_by ? await getUsernameById(church.created_by) : undefined;
  const now = nowIn(church.timezone || "UTC");

  // Start the week on today so the next few days read first.
  const order = Array.from({ length: 7 }, (_, i) => (now.day + i) % 7);
  const usedKinds = KINDS.filter((k) => schedules.some((s) => s.kind === k));
  const cols = usedKinds.length ? usedKinds : KINDS;

  const nextToday = schedules
    .filter((s) => s.day_of_week === now.day && s.start_time >= now.time)
    .sort((a, b) => a.start_time.localeCompare(b.start_time))[0];
  const [nh, nm] = now.time.split(":").map(Number);
  const minsToNext = nextToday
    ? Number(nextToday.start_time.slice(0, 2)) * 60 + Number(nextToday.start_time.slice(3, 5)) - (nh * 60 + nm)
    : 0;
  // Nothing left today: say what's over and when the next one is.
  const heldToday = KINDS.filter((k) => schedules.some((s) => s.day_of_week === now.day && s.kind === k));
  const overToday = heldToday.length
    ? `Today's ${new Intl.ListFormat("en", { type: "conjunction" }).format(heldToday.map((k) => (k === "mass" ? "Mass" : KIND_LABEL[k])))} ${heldToday.length > 1 ? "are" : "is"} over.`
    : "Nothing listed for today.";
  // Prefer the next Mass; fall back to whatever comes next.
  const later = nextToday
    ? undefined
    : (nextAfterToday(schedules.filter((s) => s.kind === "mass"), now.day) ?? nextAfterToday(schedules, now.day));
  const languages = [...new Set(schedules.map((s) => s.language).filter(Boolean))];
  const directions = `https://www.google.com/maps/dir/?api=1&destination=${church.lat},${church.lng}`;

  const timeChip = (s: Schedule, isToday: boolean) => {
    const past = isToday && s.start_time < now.time;
    const extra = [s.language, s.rite && s.rite !== church.rite ? RITE_LABEL[s.rite] : "", s.notes].filter(Boolean).join(", ");
    return (
      <Link
        key={s.id}
        href={`/schedules/${s.id}/correct`}
        title={(user && isStaff(user.role)) ? "Edit this time" : "Wrong? Suggest a correction"}
        className={`inline-flex flex-col rounded-xl px-3 py-1.5 transition-shadow hover:ring-2 hover:ring-current ${KIND_TONE[s.kind].wash} ${KIND_TONE[s.kind].text} ${past ? "opacity-45" : ""}`}
      >
        <span className="time text-[1.05rem] leading-tight font-extrabold">
          {formatTime(s.start_time, locale)}
          {s.end_time && `–${formatTime(s.end_time, locale)}`}
        </span>
        {extra && <span className="text-[0.8rem] font-bold">{extra}</span>}
      </Link>
    );
  };

  const ARROW = (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 11l18-8-8 18-2-8z" />
    </svg>
  );

  return (
    <div className="flex flex-col gap-4">
      <nav aria-label="Breadcrumb" className="text-sm text-ink-soft">
        <Link href="/churches" className="font-bold text-primary hover:underline">Churches</Link>
        {church.diocese ? (
          <>
            {" / "}
            <Link href={`/dioceses/${encodeURIComponent(church.diocese)}`} className="font-bold text-primary hover:underline">
              {church.diocese}
            </Link>
          </>
        ) : church.city ? (
          <> / {church.city}</>
        ) : null}
        {" / "}
        <span aria-current="page">{church.name}</span>
      </nav>

      <div className="flex flex-wrap items-start gap-5">
        <div className="flex min-w-0 flex-[999_1_540px] flex-col gap-4">
          <div className="flex flex-col gap-2.5">
            <div className="flex flex-wrap gap-1.5">
              <RitePill rite={church.rite} />
              {languages.length > 0 && <span className="pill">{languages.join(" · ")}</span>}
            </div>
            <h1 className="h-display text-[clamp(30px,4vw,46px)]">{church.name}</h1>
            <div className="text-ink-soft">
              <p>{church.address}</p>
              <DistanceFromYou lat={church.lat} lng={church.lng} locale={locale} />
            </div>
            {(!church.verified || church.location_quality === "approximate") && (
              <p className="hint">
                {!church.verified && "Listed from the diocese's website and not yet checked by a member. "}
                {church.location_quality === "approximate" && "The map pin is approximate. "}
                <Link href={`/churches/${id}/correct`} className="link">Know this church? Help fix it</Link>
              </p>
            )}
            <div className="mt-1 flex flex-wrap gap-2">
              <a href={directions} target="_blank" rel="noreferrer" className="btn">
                {ARROW}
                Directions
              </a>
              {church.phone && <a href={`tel:${church.phone}`} className="btn-quiet">Call</a>}
              {church.website && <a href={church.website} target="_blank" rel="noreferrer" className="btn-quiet">Website</a>}
              <ShareLinks name={church.name} url={`${site}/churches/${church.id}`} />
              {(user && isStaff(user.role)) && (
                <Link href={`/churches/${id}/correct`} className="btn-quiet">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M4 20h4L19 9l-4-4L4 16z" />
                    <path d="M13.5 6.5l4 4" />
                  </svg>
                  Edit church
                </Link>
              )}
            </div>
          </div>

          <section className="sheet flex flex-col gap-3.5 p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <h2 className="h-section text-2xl">Timings</h2>
              <a href="#add-time" className="link text-[0.95rem]">+ Add a time</a>
            </div>
            <p className="hint -mt-2">
              Local to {cityOf(church.timezone || "UTC")}. Tap a time to {(user && isStaff(user.role)) ? "edit or remove" : "correct"} it.
            </p>

            {schedules.length === 0 ? (
              <p className="rounded-[18px] border border-line p-5 text-ink-soft">
                No times yet. If you know when Mass, Confession or Adoration happens here, add it below.
              </p>
            ) : (
              <div className="overflow-hidden rounded-[18px] border border-line">
                <table className="w-full border-collapse text-left">
                  <thead className="hidden sm:table-header-group">
                    <tr className="border-b border-line">
                      <th className="w-36 px-4 py-3 font-normal"><span className="sr-only">Day</span></th>
                      {cols.map((k) => (
                        <th key={k} className={`eyebrow px-4 py-3 ${KIND_TONE[k].text}`}>
                          <span className={`mr-2 inline-block h-2.5 w-2.5 rounded-full ${KIND_TONE[k].dot}`} aria-hidden="true" />
                          {KIND_LABEL[k]}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {order.map((d) => {
                      const isToday = d === now.day;
                      const dayItems = schedules.filter((s) => s.day_of_week === d);
                      return (
                        <tr key={d} className={`block border-b border-line-soft last:border-0 sm:table-row ${isToday ? "bg-primary-soft/60" : ""}`}>
                          <th scope="row" className="block px-4 pt-3 align-top sm:table-cell sm:py-3">
                            <span className="font-extrabold">{DAYS[d]}</span>
                            {isToday && <span className="pill-primary ml-2 bg-primary text-on-primary">Today</span>}
                          </th>
                          {cols.map((k) => {
                            const items = dayItems.filter((s) => s.kind === k);
                            return (
                              <td key={k} className={`block px-4 pb-2 align-top sm:table-cell sm:py-3 ${items.length ? "" : "hidden sm:table-cell"}`}>
                                <span className={`eyebrow mb-1 block sm:hidden ${KIND_TONE[k].text}`}>{KIND_LABEL[k]}</span>
                                {items.length ? (
                                  <span className="flex flex-wrap gap-1.5">{items.map((s) => timeChip(s, isToday))}</span>
                                ) : (
                                  <span className="text-ink-faint" aria-label="None">–</span>
                                )}
                              </td>
                            );
                          })}
                          {dayItems.length === 0 && <td className="block px-4 pb-3 text-ink-faint sm:hidden">Nothing listed</td>}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            <div className="flex flex-wrap justify-between gap-3 text-sm text-ink-soft">
              <span>
                {addedBy ? (
                  <>
                    Added by <Link href={`/u/${addedBy.username}`} className="link">@{addedBy.username}</Link>
                  </>
                ) : church.source_url ? (
                  <>
                    Listed from{" "}
                    <a href={church.source_url} target="_blank" rel="noreferrer" className="link">
                      {church.diocese || church.source}
                    </a>
                  </>
                ) : null}
              </span>
              <Link href={`/churches/${id}/correct`} className="link">Suggest a fix</Link>
            </div>
          </section>

          <section id="add-time" className="sheet flex scroll-mt-6 flex-col gap-4 p-5">
            <h2 className="h-section text-2xl">Add a time</h2>
            {user ? (
              <AddScheduleForm churchId={id} churchRite={church.rite} locale={locale} />
            ) : (
              <p className="text-ink-soft">
                <Link href={`/login?next=/churches/${id}`} className="link">Log in</Link> to add times for this church.
              </p>
            )}
          </section>
        </div>

        <aside className="flex min-w-0 flex-[1_1_300px] flex-col gap-4">
          {nextToday ? (
            <div className="flex items-center gap-3 rounded-[20px] bg-live-soft px-4.5 py-4 text-live">
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="flex-none">
                <circle cx="12" cy="12" r="9" />
                <path d="M12 7v5l3 2" />
              </svg>
              <div>
                <p className="eyebrow">Next today</p>
                <p className="text-lg font-extrabold">
                  {KIND_LABEL[nextToday.kind]} at {formatTime(nextToday.start_time, locale)}
                </p>
                <p className="text-[0.95rem]">{minsToNext <= 0 ? "starting now" : minsToNext < 60 ? `in ${minsToNext} minutes` : `in ${Math.floor(minsToNext / 60)} hr ${minsToNext % 60} min`}</p>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-3 rounded-[20px] border border-line bg-white px-4.5 py-4">
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="flex-none text-primary">
                <rect x="3" y="5" width="18" height="16" rx="2" />
                <path d="M3 10h18M8 3v4M16 3v4" />
              </svg>
              <div>
                <p className="text-[0.95rem] font-bold text-ink-soft">{overToday}</p>
                {later ? (
                  <p className="text-lg font-extrabold">
                    Next {later.schedule.kind === "mass" ? "Mass" : KIND_LABEL[later.schedule.kind]}{" "}
                    {whenAhead(later.daysAhead, later.schedule.day_of_week)} at{" "}
                    <span className="time text-primary">{formatTime(later.schedule.start_time, locale)}</span>
                  </p>
                ) : (
                  <p className="font-bold">No times listed yet.</p>
                )}
              </div>
            </div>
          )}

          <Map
            center={[church.lat, church.lng]}
            zoom={16}
            points={[{ id: church.id, lat: church.lat, lng: church.lng, label: church.name }]}
            className="h-52"
          />

          <dl className="flex flex-col rounded-[20px] border border-line bg-white px-4.5 py-1.5">
            <div className="border-b border-line-soft py-3">
              <dt className="text-sm font-extrabold text-ink-soft">Address</dt>
              <dd className="font-bold">
                <a href={directions} target="_blank" rel="noreferrer" className="hover:underline">{church.address}</a>
              </dd>
            </div>
            {church.diocese ? (
              <div className="border-b border-line-soft py-3">
                <dt className="text-sm font-extrabold text-ink-soft">Diocese</dt>
                <dd className="font-bold">
                  <Link href={`/dioceses/${encodeURIComponent(church.diocese)}`} className="text-primary hover:underline">{church.diocese}</Link>
                </dd>
              </div>
            ) : null}
            {church.phone ? (
              <div className="border-b border-line-soft py-3">
                <dt className="text-sm font-extrabold text-ink-soft">Parish office</dt>
                <dd className="font-bold"><a href={`tel:${church.phone}`} className="text-primary hover:underline">{church.phone}</a></dd>
              </div>
            ) : null}
            {church.website ? (
              <div className="border-b border-line-soft py-3">
                <dt className="text-sm font-extrabold text-ink-soft">Website</dt>
                <dd className="truncate font-bold">
                  <a href={church.website} target="_blank" rel="noreferrer" className="text-primary hover:underline">
                    {church.website.replace(/^https?:\/\//, "").replace(/\/$/, "")}
                  </a>
                </dd>
              </div>
            ) : null}
            <div className="py-3">
              <dt className="text-sm font-extrabold text-ink-soft">Rite</dt>
              <dd className="pt-0.5"><RitePill rite={church.rite} /></dd>
            </div>
          </dl>

          <div className="flex flex-col gap-2.5 rounded-[20px] border-[1.5px] border-dashed border-line-strong p-4.5">
            <h2 className="font-display text-lg font-extrabold">Something wrong with this church?</h2>
            <p className="text-[0.95rem] text-ink-soft">Wrong address, moved pin, closed for good? Suggest a correction and a reviewer will check it.</p>
            <Link href={`/churches/${id}/correct`} className="btn-quiet self-start">Suggest a correction</Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
