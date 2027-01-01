"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { CallbackForm } from "@/components/forms/callback-form";
import { siteConfig } from "@/lib/site";

const KEY = "pce_rappel_vu";
const DESKTOP_DELAY = 4_000;
const MOBILE_DELAY = 8_000;

// Pages où la fenêtre gênerait : formulaire déjà présent, recrutement, partenaires et textes légaux.
const SKIP = /^\/(contact|devis|espace-partenaires|mentions-legales|politique-confidentialite)/;

function seen() {
  try {
    return sessionStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

function markSeen() {
  try {
    sessionStorage.setItem(KEY, "1");
  } catch {
    // Stockage bloqué : la fenêtre reste limitée à une ouverture par chargement de page.
  }
}

/**
 * Fenêtre « On vous rappelle », ouverte une seule fois par visite.
 * Sur téléphone, elle attend que le visiteur ait commencé à lire : Google pénalise
 * les fenêtres qui couvrent la page dès l'arrivée.
 */
export function CallbackPopup() {
  const pathname = usePathname();
  const dialog = useRef<HTMLDialogElement>(null);
  const shown = useRef(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (shown.current || SKIP.test(pathname) || seen()) return;
    const mobile = window.matchMedia("(max-width: 767px)").matches;
    const start = Date.now();
    const timer = window.setInterval(() => {
      if (Date.now() - start < (mobile ? MOBILE_DELAY : DESKTOP_DELAY)) return;
      if (document.hidden || (mobile && window.scrollY < 300)) return;
      // On n'interrompt ni une saisie, ni une fenêtre déjà ouverte, ni la lecture du bloc de rappel de la page.
      if (document.activeElement?.matches("input, textarea, select, iframe")) return;
      if (document.querySelector('[role="dialog"], dialog[open], [aria-expanded="true"][aria-controls]')) return;
      // Sur l'accueil, la visite 3D passe d'abord : la fenêtre vient juste après.
      const visite = document.querySelector("[data-visite]")?.getBoundingClientRect();
      if (visite && visite.bottom > window.innerHeight * 0.9) return;
      const block = document.getElementById("rappel")?.getBoundingClientRect();
      if (block && block.top < window.innerHeight && block.bottom > 0) return;
      window.clearInterval(timer);
      shown.current = true;
      markSeen();
      setOpen(true);
    }, 500);
    return () => window.clearInterval(timer);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    dialog.current?.showModal();
    const root = document.documentElement;
    const previous = root.style.overflow;
    root.style.overflow = "hidden";
    return () => {
      root.style.overflow = previous;
    };
  }, [open]);

  // Lien suivi depuis la fenêtre (politique de confidentialité) : elle se ferme.
  useEffect(() => setOpen(false), [pathname]);

  if (!open) return null;

  return (
    <dialog
      ref={dialog}
      aria-labelledby="rappel-fenetre-titre"
      onClose={() => setOpen(false)}
      onClick={(event) => {
        if (event.target === event.currentTarget) dialog.current?.close();
      }}
      className="callback-popup m-0 mt-auto max-h-[92dvh] w-full max-w-none overflow-y-auto overscroll-contain rounded-t-[28px] bg-[#dbe6fc] p-0 text-[#101828] md:m-auto md:max-w-[1040px] md:rounded-[28px]"
    >
      <div className="relative grid gap-4 p-4 pt-6 md:grid-cols-[5fr,7fr] md:items-center md:gap-10 md:p-10">
        <button
          type="button"
          onClick={() => dialog.current?.close()}
          aria-label="Fermer"
          className="absolute right-3 top-3 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-[#1e3a6e] text-white transition-colors hover:bg-[#2a4d8f] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1d6fe0]"
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
        <div className="pl-1 pr-14 md:p-0">
          <h2 id="rappel-fenetre-titre" className="font-display text-[1.7rem] font-extrabold leading-[1.05] tracking-tight md:text-5xl">
            Pas le temps d&apos;écrire&nbsp;? <span className="text-[#1d6fe0]">On vous rappelle.</span>
          </h2>
          <p className="mt-2 text-[15px] leading-relaxed text-[#344054] md:mt-5 md:text-lg">
            Laissez votre prénom et votre numéro. Nous vous appelons sous 24&nbsp;h, {siteConfig.hours}.
          </p>
        </div>
        <div className="md:mt-8">
          <CallbackForm compact />
        </div>
      </div>
    </dialog>
  );
}
