import Link from "next/link";
import ChurchForm from "@/components/ChurchForm";
import { createChurch } from "@/lib/actions";
import { requireUser } from "@/lib/auth";
import { getDioceses } from "@/lib/data";

export const metadata = { title: "Add a church" };

export default async function NewChurchPage() {
  const [, dioceses] = await Promise.all([requireUser("/churches/new"), getDioceses()]);
  return (
    <div className="max-w-2xl space-y-6">
      <h1 className="h-display text-5xl">Add a church</h1>
      <p className="text-ink-soft">
        Check the <Link href="/churches" className="link text-ink">church list</Link> first so it isn&apos;t added twice.
        Once it&apos;s saved you can add its Mass, Confession and Adoration times.
      </p>
      <ChurchForm action={createChurch} mode="create" dioceses={dioceses.map((d) => d.name)} />
    </div>
  );
}
