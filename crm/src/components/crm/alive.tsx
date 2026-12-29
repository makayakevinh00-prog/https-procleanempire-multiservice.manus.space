"use client";

import { useEffect } from "react";
import { inclinaison } from "@/lib/relief";

/**
 * Trois touches de vie pour tout le CRM, sans rien afficher :
 * le reflet des cartes suit la souris, les cartes « data-tilt » se penchent vers elle, et la « pièce qui s'allume » ne se joue qu'une fois par ouverture.
 */
export function Alive() {
  useEffect(() => {
    let frame = 0;
    let tilted: HTMLElement | null = null;
    const flat = () => { tilted?.style.removeProperty("--rx"); tilted?.style.removeProperty("--ry"); tilted = null; };
    const onMove = (e: PointerEvent) => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        if (e.pointerType === "mouse") {
          document.querySelector<HTMLElement>(".pce-tour-look")?.style.setProperty("--look", String(Math.round((e.clientX / window.innerWidth) * 200 - 100) / 100));
          const tilt = (e.target as Element | null)?.closest?.("[data-tilt]") as HTMLElement | null;
          if (tilt !== tilted) flat();
          if (tilt) {
            const b = tilt.getBoundingClientRect(), a = inclinaison(e.clientX - b.left, e.clientY - b.top, b.width, b.height, 4);
            tilt.style.setProperty("--rx", `${a.rx.toFixed(2)}deg`);
            tilt.style.setProperty("--ry", `${a.ry.toFixed(2)}deg`);
            tilted = tilt;
          }
        }
        const card = (e.target as Element | null)?.closest?.(".pce-card") as HTMLElement | null;
        if (!card) return;
        const box = card.getBoundingClientRect();
        card.style.setProperty("--mx", `${e.clientX - box.left}px`);
        card.style.setProperty("--my", `${e.clientY - box.top}px`);
      });
    };
    document.addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", flat);
    try { sessionStorage.setItem("pce-lit", "1"); } catch {}
    const off = window.setTimeout(() => document.documentElement.classList.remove("lights-on"), 1800);
    return () => {
      document.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", flat);
      flat();
      cancelAnimationFrame(frame);
      window.clearTimeout(off);
    };
  }, []);
  return null;
}
