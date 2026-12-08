"use client";

import { useSearchParams } from "next/navigation";

/** Message d'erreur du paiement (renvoyé dans l'adresse par l'action d'abonnement). */
export function AboError() {
  const msg = useSearchParams().get("abo_error");
  if (!msg) return null;
  return <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-800">{msg.slice(0, 300)}</p>;
}
