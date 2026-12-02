import Link from "next/link";
import { notFound } from "next/navigation";
import DistanceFromYou from "@/components/DistanceFromYou";
import Map from "@/components/Map";
import { ShareLinks } from "@/components/ShareLinks";
import { AddScheduleForm } from "@/components/ScheduleForms";
import { getCurrentUser } from "@/lib/auth";
import { getChurch, getSchedulesForChurch, getUsernameById, type Schedule } from "@/lib/data";
import { DAYS, KINDS, KIND_LABEL, KIND_TONE, RITE_LABEL, formatTime } from "@/lib/constants";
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
  const addedBy = church.created_by ? await getUsernameById(church.created_by) : undefined;
  const now = nowIn(church.timezone || "UTC");

  // Start the week on today so the next few days read first.
  const order = Array.from({ length: 7 }, (_, i) => (now.day + i) % 7);
  const usedKinds = KINDS.filter((k) => schedules.some((s) => s.kind === k));
  const cols = usedKinds.length ? usedKinds : KINDS;

  const timeChip = (s: Schedule, isToday: boolean) => {
    const past = isToday && s.start_time < now.time;
    const extra = [s.language, s.rite && s.rite !== church.rite ? RITE_LABEL[s.rite] : "", s.notes].filter(Boolean).join(", ");
    return (
      <Link
        key={s.id}
        href={`/schedules/${s.id}/correct`}
        title="Wrong? Suggest a correction"
        className={`group inline-flex flex-wrap items-baseline gap-x-1.5 rounded-lg px-2 py-0.5 hover:bg-paper ${past ? "opacity-45" : ""}`}
      >
        <span className={`time font-semibold ${KIND_TONE[s.kind].text}`}>
          {formatTime(s.start_time, locale)}
          {s.end_time && `–${formatTime(s.end_time, locale)}`}
        </span>
        {extra && <span className="text-sm text-ink-soft">{extra}</span>}
      </Link>
    );
  };

  return (
    <div className="space-y-10">
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="space-y-3">
          <h1 className="h-display text-4xl sm:text-6xl">{church.name}</h1>
          <p className="text-lg">{church.address}</p>
          <DistanceFromYou lat={church.lat} lng={church.lng} locale={locale} />
          {church.diocese ? (
            <p>
              <span className="text-ink-soft">Diocese: </span>
              <Link href={`/dioceses/${encodeURIComponent(church.diocese)}`} className="link font-semibold">
                {church.diocese}
              </Link>
            </p>
          ) : null}
          <p className="text-ink-soft">
            {RITE_LABEL[church.rite]} rite. Times shown are local to {cityOf(church.timezone || "UTC")}.
          </p>
          <div className="flex flex-wrap gap-2 pt-2">
            <a
              href={`https://www.google.com/maps/dir/?api=1&destination=${church.lat},${church.lng}`}
              target="_blank"
              rel="noreferrer"
              className="btn"
            >
              Get directions
            </a>
            {church.phone && <a href={`tel:${church.phone}`} className="btn-quiet">Call {church.phone}</a>}
            {church.website && <a href={church.website} target="_blank" rel="noreferrer" className="btn-quiet">Website</a>}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-ink-soft">Share:</span>
            <ShareLinks name={church.name} url={`${site}/churches/${church.id}`} compact />
          </div>
        </div>
        <Map
          center={[church.lat, church.lng]}
          zoom={16}
          points={[{ id: church.id, lat: church.lat, lng: church.lng, label: church.name }]}
          className="h-56"
        />
      </div>

      <section className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="h-section">This week</h2>
          <p className="hint">Tap a time to correct it.</p>
        </div>

        {schedules.length === 0 ? (
          <p className="border-y border-line py-6 text-ink-soft">
            No times yet. If you know when Mass, Confession or Adoration happens here, add it below.
          </p>
        ) : (
          <div className="overflow-hidden rounded-2xl bg-white ring-1 ring-line">
            <table className="w-full border-collapse text-left">
              <thead className="hidden sm:table-header-group">
                <tr className="border-b border-line">
                  <th className="w-36 px-4 py-3 font-normal text-ink-soft"><span className="sr-only">Day</span></th>
                  {cols.map((k) => (
                    <th key={k} className="px-4 py-3">
                      <span className={`mr-2 inline-block h-2 w-2 rounded-full ${KIND_TONE[k].dot}`} aria-hidden="true" />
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
                    <tr
                      key={d}
                      className="block border-b border-line last:border-0 sm:table-row"
                      style={isToday ? { background: "color-mix(in srgb, var(--season) 7%, white)" } : undefined}
                    >
                      <th scope="row" className="block px-4 pt-3 align-top sm:table-cell sm:py-3">
                        <span className="font-semibold">{DAYS[d]}</span>
                        {isToday && <span className="ml-2 text-sm font-semibold" style={{ color: "var(--season)" }}>Today</span>}
                      </th>
                      {cols.map((k) => {
                        const items = dayItems.filter((s) => s.kind === k);
                        return (
                          <td key={k} className={`block px-4 pb-1 align-top sm:table-cell sm:py-3 ${items.length ? "" : "hidden sm:table-cell"}`}>
                            <span className="mr-2 text-sm text-ink-soft sm:hidden">{KIND_LABEL[k]}</span>
                            {items.length ? (
                              <span className="-mx-2 inline-flex flex-wrap">{items.map((s) => timeChip(s, isToday))}</span>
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
      </section>

      <section className="grid gap-10 border-t border-line pt-8 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="space-y-4">
          <h2 className="h-section">Add a time</h2>
          {user ? (
            <AddScheduleForm churchId={id} churchRite={church.rite} />
          ) : (
            <p className="text-ink-soft">
              <Link href={`/login?next=/churches/${id}`} className="link font-semibold text-ink">Log in</Link> to add
              times for this church.
            </p>
          )}
        </div>
        <aside className="space-y-3 text-[0.95rem] text-ink-soft">
          <h2 className="label text-ink">Something wrong with this church?</h2>
          <p>Wrong address, moved pin, closed for good? Suggest a correction and a reviewer will check it.</p>
          <Link href={`/churches/${id}/correct`} className="btn-quiet">Suggest a correction</Link>
          {addedBy && (
            <p className="pt-4">
              Added by <Link href={`/u/${addedBy.username}`} className="link text-ink">{addedBy.name}</Link>
            </p>
          )}
        </aside>
      </section>
    </div>
  );
}
