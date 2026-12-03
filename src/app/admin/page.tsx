import Link from "next/link";
import { reviewCorrection } from "@/lib/actions";
import AdminNav from "@/components/AdminNav";
import { requireAdmin } from "@/lib/auth";
import { getChurch, getPendingCorrections, getSchedule } from "@/lib/data";
import { DAYS, KIND_LABEL, RITE_LABEL, formatTime, type Kind, type Rite } from "@/lib/constants";

export const metadata = { title: "Review corrections" };

function show(key: string, v: unknown): string {
  if (v === undefined || v === null || v === "") return "—";
  if (key === "day_of_week") return DAYS[Number(v)] ?? String(v);
  if (key === "kind") return KIND_LABEL[v as Kind] ?? String(v);
  if (key === "start_time" || key === "end_time") return formatTime(String(v));
  if (key === "rite") return RITE_LABEL[v as Rite] ?? "Same as church";
  return String(v);
}

export default async function AdminPage() {
  const me = await requireAdmin();
  const pending = await Promise.all(
    (await getPendingCorrections()).map(async (c) => {
      const target =
        c.target_type === "church" ? await getChurch(c.target_id) : await getSchedule(c.target_id);
      const church =
        c.target_type === "church"
          ? (target as Awaited<ReturnType<typeof getChurch>>)
          : target
            ? await getChurch((target as { church_id: number }).church_id)
            : undefined;
      return { ...c, target, church };
    }),
  );

  return (
    <div className="max-w-4xl space-y-6">
      <AdminNav role={me.role} current="corrections" />
      <h1 className="h-display text-[clamp(34px,5vw,48px)]">Review corrections</h1>
      {pending.length === 0 && <p className="card p-5 text-ink-soft">Nothing to review. You&apos;re all caught up.</p>}
      <ul className="space-y-4">
        {pending.map((c) => {
          const { target, church } = c;
          const proposed = JSON.parse(c.proposed) as Record<string, unknown>;
          return (
            <li key={c.id} className="sheet space-y-4 p-5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="font-display text-xl font-bold">
                  {c.action === "delete" ? "Remove" : "Change"} {c.target_type === "church" ? "church" : "a time"}
                  {church && (
                    <>
                      {" at "}
                      <Link href={`/churches/${church.id}`} className="text-primary hover:underline" target="_blank">{church.name}</Link>
                    </>
                  )}
                </h2>
                <span className="text-sm text-ink-soft">
                  by <Link href={`/u/${c.submitter}`} className="font-bold text-primary hover:underline">@{c.submitter}</Link>, {new Date(c.created_at).toLocaleString()}
                </span>
              </div>
              {!target && <p className="font-bold text-danger">This item no longer exists. Reject the correction.</p>}
              <blockquote className="rounded-2xl bg-paper px-4 py-3 text-ink-soft">{c.reason}</blockquote>
              {c.action === "update" && target && (
                <table className="w-full text-[0.95rem]">
                  <thead>
                    <tr className="text-left text-ink-soft">
                      <th className="py-1 font-normal">Field</th>
                      <th className="font-normal">Now</th>
                      <th className="font-normal">Suggested</th>
                    </tr>
                  </thead>
                  <tbody>
                    {Object.entries(proposed).map(([k, v]) => (
                      <tr key={k} className="border-t border-line">
                        <td className="py-1 font-medium">{k.replace(/_/g, " ")}</td>
                        <td className="text-ink-soft line-through">{show(k, (target as Record<string, unknown>)[k])}</td>
                        <td className="font-semibold">{show(k, v)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              {c.action === "delete" && target && c.target_type === "schedule" && (
                <p>
                  Time: {KIND_LABEL[(target as { kind: Kind }).kind]}, {DAYS[(target as { day_of_week: number }).day_of_week]}{" "}
                  {(target as { start_time: string }).start_time}
                </p>
              )}
              <form action={reviewCorrection} className="flex flex-wrap items-center gap-2">
                <input type="hidden" name="id" value={c.id} />
                <input name="note" placeholder="Note to the contributor (optional)" className="input min-w-0 flex-1" />
                {target && (
                  <button name="decision" value="approve" className="btn">Approve</button>
                )}
                <button name="decision" value="reject" className="btn-quiet">Reject</button>
              </form>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
