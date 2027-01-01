"use client";

import Image from "next/image";
import { useState } from "react";

/** Avant / après : le visiteur passe la raclette sur la photo. Un curseur natif, donc utilisable au clavier et au doigt. */
export function BeforeAfter() {
  const [value, setValue] = useState(50);
  return (
    <figure>
      <div className="relative aspect-[4/3] select-none overflow-hidden rounded-[28px] bg-[#dbe6fc] has-[:focus-visible]:outline has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-offset-4 has-[:focus-visible]:outline-[#1d6fe0]">
        <Image src="/media/photos/cuir-rouge-avant.webp" alt="Siège en cuir rouge avant nettoyage, terni et grisé" fill sizes="(min-width: 1024px) 50vw, 100vw" className="object-cover object-[50%_68%]" />
        <div className="absolute inset-0" style={{ clipPath: `inset(0 ${100 - value}% 0 0)` }}>
          <Image src="/media/photos/cuir-rouge-apres.webp" alt="Le même siège après nettoyage, le rouge est revenu" fill sizes="(min-width: 1024px) 50vw, 100vw" className="object-cover object-[50%_60%]" />
        </div>
        <span aria-hidden className={`absolute left-4 top-4 rounded-full bg-white px-4 py-1.5 text-sm font-semibold text-[#1e3a6e] transition-opacity ${value < 18 ? "opacity-0" : ""}`}>Après</span>
        <span aria-hidden className={`absolute right-4 top-4 rounded-full bg-white px-4 py-1.5 text-sm font-semibold text-[#475467] transition-opacity ${value > 82 ? "opacity-0" : ""}`}>Avant</span>
        {/* La raclette : lame sur toute la hauteur, manche au milieu. */}
        <span aria-hidden className="pointer-events-none absolute inset-y-0 w-1.5 -translate-x-1/2 bg-white shadow-[0_0_0_1px_rgba(16,24,40,0.15)]" style={{ left: `${value}%` }}>
          <span className="absolute left-1/2 top-1/2 flex h-14 w-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-[#1e3a6e] text-white">
            <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 6l-6 6 6 6M15 6l6 6-6 6" /></svg>
          </span>
        </span>
        <input
          type="range"
          min={0}
          max={100}
          value={value}
          onChange={(event) => setValue(Number(event.target.value))}
          aria-label="Comparer le siège avant et après nettoyage"
          aria-valuetext={`${value} % de la photo après nettoyage`}
          className="absolute inset-0 h-full w-full cursor-ew-resize touch-pan-y opacity-0"
        />
      </div>
      <figcaption className="mt-4 text-base text-[#475467]">Glissez pour nettoyer. Siège en cuir, avant et après notre passage.</figcaption>
    </figure>
  );
}
