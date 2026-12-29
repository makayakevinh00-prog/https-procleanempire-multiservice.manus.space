"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { cibleNavigation } from "@/lib/nav-pending";

const Pending = createContext<string | null>(null);

/** Page affichée, ou celle qu'on vient de demander : le menu et les onglets réagissent dès le clic, sans attendre le serveur. */
export function useActivePath(): string {
  const path = usePathname();
  return useContext(Pending) ?? path;
}

/** Écoute les clics sur les liens du CRM et affiche une fine barre en haut tant que la page demandée n'est pas arrivée. */
export function NavPending({ children }: { children: React.ReactNode }) {
  const path = usePathname(), search = useSearchParams().toString();
  const [to, setTo] = useState<string | null>(null);
  useEffect(() => { setTo(null); }, [path, search]);
  useEffect(() => {
    const on = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a) return;
      const next = cibleNavigation({ href: a.href, ici: location.href, target: a.target, download: a.hasAttribute("download"), special: e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey });
      if (next) setTo(next);
    };
    document.addEventListener("click", on, true);
    return () => document.removeEventListener("click", on, true);
  }, []);
  // Garde-fou : une page qui n'arrive jamais ne laisse pas la barre tourner sans fin.
  useEffect(() => { if (!to) return; const t = window.setTimeout(() => setTo(null), 12_000); return () => window.clearTimeout(t); }, [to]);
  return (
    <Pending.Provider value={to}>
      {to && <div aria-hidden className="pce-progress" />}
      {children}
    </Pending.Provider>
  );
}
