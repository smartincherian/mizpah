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
  if (state.error) return <p role="alert" className="rounded-2xl border border-[#f0c9ca] bg-[#fdf0f0] px-4 py-3 text-[0.95rem] font-bold text-danger">{state.error}</p>;
  if (state.ok)
    return <p role="status" className="rounded-2xl bg-live-soft px-4 py-3 text-[0.95rem] font-bold text-live">{state.ok}</p>;
  return null;
}
