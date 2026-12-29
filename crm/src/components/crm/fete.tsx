"use client";

import { useEffect, useState } from "react";
import { feteAFaire } from "@/lib/relief";

const COLORS = ["#004aad", "#5b9bff", "#ffffff", "#ffd27a", "#5ee2a0"];
const PIECES = Array.from({ length: 56 }, (_, i) => ({
  left: (i * 37) % 100, color: COLORS[i % COLORS.length], delay: (i * 53) % 900, dur: 2400 + ((i * 131) % 1500), drift: ((i * 29) % 160) - 80, turn: 360 + ((i * 97) % 900),
}));

/** Objectif du mois atteint : une pluie de confettis aux couleurs de l'entreprise, une seule fois par mois et par appareil. */
export function Fete({ billed, target, month }: { billed: number; target: number | null; month: string }) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const key = `pce-fete-${new Date().getFullYear()}-${month}`;
    let seen = false;
    try { seen = localStorage.getItem(key) === "1"; } catch { /* navigation privée */ }
    if (!feteAFaire(billed, target, seen) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    setOn(true);
    // Notée comme vue à la fin seulement : une page quittée trop vite rejouera la fête.
    const t = window.setTimeout(() => { setOn(false); try { localStorage.setItem(key, "1"); } catch { /* navigation privée */ } }, 5000);
    return () => window.clearTimeout(t);
  }, [billed, target, month]);
  if (!on) return null;
  return (
    <div aria-hidden className="pce-fete">
      {PIECES.map((p, i) => <i key={i} style={{ left: `${p.left}%`, background: p.color, animationDelay: `${p.delay}ms`, animationDuration: `${p.dur}ms`, "--dx": `${p.drift}px`, "--turn": `${p.turn}deg` } as React.CSSProperties} />)}
    </div>
  );
}
