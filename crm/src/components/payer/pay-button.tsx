"use client";

import { useFormStatus } from "react-dom";

/** Se bloque dès le premier appui : pas de double envoi. */
export function PayButton({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <button disabled={pending} className="h-14 w-full rounded-full bg-[#1e3a6e] text-[17px] font-semibold text-white transition-colors hover:bg-[#16305d] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1e3a6e] disabled:opacity-70">
      {pending ? "Ouverture du paiement…" : label}
    </button>
  );
}
