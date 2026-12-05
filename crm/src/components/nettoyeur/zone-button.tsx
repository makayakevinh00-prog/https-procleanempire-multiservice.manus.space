"use client";

import { useState } from "react";
import { cleanerZoneAction } from "@/app/actions/nettoyeur";

/** « Travailler ici » : demande confirmation avant de changer de secteur (le secteur d'origine est gardé, on peut y revenir). */
export function ZoneButton({ token, postal, city }: { token: string; postal: string; city: string }) {
  const [ask, setAsk] = useState(false);
  if (!ask) return <button type="button" onClick={() => setAsk(true)} className="rounded-xl border border-[var(--a-pri)] px-3 py-2 text-[13px] font-extrabold text-[var(--a-pri)]">Travailler ici</button>;
  return (
    <form action={cleanerZoneAction.bind(null, token, postal, city)} className="w-44 space-y-1.5 text-right">
      <p className="text-[12px] font-semibold text-[var(--a-mute)]">Voir les ménages autour de {city} ? Vous pourrez revenir à votre secteur.</p>
      <div className="flex justify-end gap-1.5">
        <button type="button" onClick={() => setAsk(false)} className="rounded-xl px-3 py-2 text-[13px] font-extrabold text-[var(--a-mute)]">Annuler</button>
        <button className="rounded-xl bg-[var(--a-pri)] px-3 py-2 text-[13px] font-extrabold text-white">Confirmer</button>
      </div>
    </form>
  );
}
