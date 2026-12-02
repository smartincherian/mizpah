"use client";

import { useFormStatus } from "react-dom";
import type { FormState } from "@/lib/actions";

export function SubmitButton({ children, className = "btn" }: { children: React.ReactNode; className?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className={className}>
      {pending ? "Saving…" : children}
    </button>
  );
}

export function FormMessage({ state }: { state: FormState }) {
  if (!state) return null;
  if (state.error) return <p role="alert" className="rounded-xl border-l-4 border-[#A4161A] bg-white p-3 text-[0.95rem] text-ink">{state.error}</p>;
  if (state.ok)
    return <p role="status" className="rounded-xl border-l-4 border-season bg-white p-3 text-[0.95rem] text-ink">{state.ok}</p>;
  return null;
}
