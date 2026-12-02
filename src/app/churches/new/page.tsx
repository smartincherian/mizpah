import Link from "next/link";
import ChurchForm from "@/components/ChurchForm";
import { createChurch } from "@/lib/actions";
import { requireUser } from "@/lib/auth";
import { getDioceses } from "@/lib/data";

export const metadata = { title: "Add a church" };

export default async function NewChurchPage() {
  const [, dioceses] = await Promise.all([requireUser("/churches/new"), getDioceses()]);
  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <h1 className="h-display text-[clamp(34px,5vw,48px)]">Add a church</h1>
      <p className="text-ink-soft">
        Check the <Link href="/churches" className="link">church list</Link> first so it isn&apos;t added twice.
        Once it&apos;s saved you can add its Mass, Confession and Adoration times.
      </p>
      <div className="sheet p-5 sm:p-7">
        <ChurchForm action={createChurch} mode="create" dioceses={dioceses.map((d) => d.name)} />
      </div>
    </div>
  );
}
