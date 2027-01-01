"use client";

import { siteConfig } from "@/lib/site";
import { getDictionary } from "@/lib/i18n";

const t = getDictionary("fr");

/**
 * Accès rapide sur téléphone : barre basse WhatsApp et Prendre RDV.
 * Sur ordinateur, le bouton de l'en-tête fixe suffit.
 */
export function BookingButton() {
  return (
    <>
      <nav
        aria-label={t.cta.quickContact}
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-2 border-t border-black/10 bg-white/[0.98] md:hidden"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        <a
          href={siteConfig.whatsappHref}
          target="_blank"
          rel="noreferrer"
          className="flex flex-col items-center gap-0.5 py-2.5 text-xs font-semibold text-ink"
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
            <path d="M4 20l1.3-3.9A8 8 0 1112 20a8 8 0 01-3.9-1L4 20z" strokeLinejoin="round" />
          </svg>
          WhatsApp
        </a>
        <a
          href={siteConfig.bookingUrl}
          className="m-1.5 flex flex-col items-center justify-center gap-0.5 rounded-xl bg-[#1d6fe0] text-xs font-semibold text-white"
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
            <rect x="3" y="5" width="18" height="16" rx="2" />
            <path d="M16 3v4M8 3v4M3 10h18" strokeLinecap="round" />
          </svg>
          {t.cta.booking}
        </a>
      </nav>
      <div aria-hidden className="h-16 bg-[#1e3a6e] md:hidden" />
    </>
  );
}
