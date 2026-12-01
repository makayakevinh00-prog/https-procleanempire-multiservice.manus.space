"use client";

import { useRef } from "react";
import { Search } from "lucide-react";

type Opt = { value: string; label: string };

/** Filtres de la page Prospection : la liste se met à jour dès qu'on change la ville ou le type. */
export function ProspectFilters({ vue, ville, type, q, villes, types }: { vue: string; ville: string; type: string; q: string; villes: Opt[]; types: Opt[] }) {
  const form = useRef<HTMLFormElement>(null);
  const go = () => form.current?.requestSubmit();
  const sel = "h-11 min-w-0 flex-1 rounded-lg border border-slate-300 bg-card px-3 text-[15px] focus-visible:border-primary focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/15 sm:flex-none sm:min-w-[11rem]";
  return (
    <form ref={form} method="get" action="/prospection" className="mb-4 flex flex-wrap items-center gap-2">
      <input type="hidden" name="vue" value={vue} />
      <select name="ville" defaultValue={ville} onChange={go} aria-label="Ville" className={sel}>
        <option value="">Toutes les villes</option>
        {villes.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
      <select name="type" defaultValue={type} onChange={go} aria-label="Type de structure" className={sel}>
        <option value="">Tous les types</option>
        {types.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
      <div className="relative min-w-[12rem] flex-1">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input name="q" defaultValue={q} placeholder="Nom, téléphone, interlocuteur…" className="h-11 w-full rounded-lg border border-slate-300 bg-card pl-9 pr-3 text-[15px] placeholder:text-slate-400 focus-visible:border-primary focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/15" />
      </div>
      {(ville || type || q) && <a href={`/prospection?vue=${vue}`} className="px-2 text-sm font-semibold text-primary hover:underline">Effacer</a>}
    </form>
  );
}
