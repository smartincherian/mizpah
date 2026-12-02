import Link from "next/link";
import { notFound } from "next/navigation";
import ChurchForm from "@/components/ChurchForm";
import { submitChurchCorrection } from "@/lib/actions";
import { requireUser } from "@/lib/auth";
import { getChurch, getDioceses } from "@/lib/data";

export const metadata = { title: "Suggest a correction" };

export default async function CorrectChurchPage({ params }: PageProps<"/churches/[id]/correct">) {
  const id = Number((await params).id);
  const [, church, dioceses] = await Promise.all([requireUser(`/churches/${id}/correct`), getChurch(id), getDioceses()]);
  if (!church) notFound();
  return (
    <div className="max-w-2xl space-y-6">
      <Link href={`/churches/${id}`} className="link text-ink-soft">Back to {church.name}</Link>
      <h1 className="h-display text-5xl">Suggest a correction</h1>
      <p className="text-ink-soft">
        Change whatever is wrong. A reviewer checks it before it goes live, and once approved it counts towards your profile.
      </p>
      <ChurchForm action={submitChurchCorrection} mode="correct" initial={church} dioceses={dioceses.map((d) => d.name)} />
    </div>
  );
}
