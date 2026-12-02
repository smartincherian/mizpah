import { RITE_LABEL, RITE_TONE, type Rite } from "@/lib/constants";

/** A rite tag in that rite's colour. */
export function RitePill({ rite, className = "" }: { rite: Rite; className?: string }) {
  const tone = RITE_TONE[rite] ?? RITE_TONE.other;
  return (
    <span
      className={`inline-flex flex-none items-center rounded-full px-2.5 py-0.5 text-[0.82rem] font-extrabold whitespace-nowrap ${className}`}
      style={{ color: tone.fg, background: tone.bg }}
    >
      {RITE_LABEL[rite] ?? rite}
    </span>
  );
}
