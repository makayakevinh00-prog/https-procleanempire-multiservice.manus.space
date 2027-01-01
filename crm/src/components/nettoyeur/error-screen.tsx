"use client";

import { useEffect } from "react";

/** Un écran n'a pas pu s'afficher : message clair en français et « Réessayer », au lieu d'une page blanche en anglais. */
export function ErrorScreen({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { console.error("[écran]", error.digest ?? "", error.message); }, [error]);
  return (
    <main role="alert" className="flex min-h-[70vh] flex-col items-center justify-center gap-3 px-6 text-center">
      <h1 className="text-2xl font-extrabold">Cet écran n&apos;a pas pu s&apos;ouvrir</h1>
      <p className="max-w-xs text-[15px] text-[#667085]">Rien n&apos;est perdu. Vérifiez votre connexion, puis réessayez.</p>
      <button type="button" onClick={reset} className="mt-2 h-12 rounded-2xl bg-[#004aad] px-6 text-[16px] font-extrabold text-white">Réessayer</button>
      <button type="button" onClick={() => window.location.reload()} className="h-11 px-4 text-[15px] font-bold text-[#004aad]">Recharger la page</button>
    </main>
  );
}
