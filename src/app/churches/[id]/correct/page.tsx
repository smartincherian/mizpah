import Link from "next/link";
import { notFound } from "next/navigation";
import ChurchForm from "@/components/ChurchForm";
import { submitChurchCorrection } from "@/lib/actions";
import { requireUser } from "@/lib/auth";
import { isStaff } from "@/lib/roles";
import { getChurch, getDioceses } from "@/lib/data";

export const metadata = { title: "Suggest a correction" };

export default async function CorrectChurchPage({ params }: PageProps<"/churches/[id]/correct">) {
  const id = Number((await params).id);
  const [user, church, dioceses] = await Promise.all([requireUser(`/churches/${id}/correct`), getChurch(id), getDioceses()]);
  if (!church) notFound();
  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <nav aria-label="Breadcrumb" className="text-sm text-ink-soft">
        <Link href={`/churches/${id}`} className="font-bold text-primary hover:underline">{church.name}</Link> / {isStaff(user.role) ? "Edit" : "Suggest a correction"}
      </nav>
      <h1 className="h-display text-[clamp(34px,5vw,48px)]">{isStaff(user.role) ? "Edit church" : "Suggest a correction"}</h1>
      <p className="text-ink-soft">
        {isStaff(user.role)
          ? "You're an admin, so your changes go live as soon as you save."
          : "Change whatever is wrong. A reviewer checks it before it goes live, and once approved it counts towards your profile."}
      </p>
      <div className="sheet p-5 sm:p-7">
        <ChurchForm action={submitChurchCorrection} mode="correct" admin={isStaff(user.role)} initial={church} dioceses={dioceses.map((d) => d.name)} />
      </div>
    </div>
  );
}
