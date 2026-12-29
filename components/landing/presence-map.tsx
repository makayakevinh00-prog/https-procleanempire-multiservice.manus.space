"use client";

import { useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { FOCUS, H2 } from "@/components/landing/ui";
import { IDF_VIEW, idfPaths } from "@/lib/content/idf-map";
import { places } from "@/lib/content/presence";

const ACTIVE = new Set(["95", "75"]);
const STEM = 4.5; // hauteur des épingles, en % de la largeur d'écran

/** Carte en relief de l'Île-de-France : d'où partent les équipes, et les lieux entretenus en ce moment. */
export function PresenceMap() {
  const reduced = useReducedMotion();
  const [current, setCurrent] = useState<string | null>(null);
  const teams = places.filter((place) => place.team).map((place) => place.city);

  return (
    <section className="lp-night overflow-hidden bg-[#0b1730] text-white" aria-labelledby="lp-carte">
      <div className="mx-auto grid max-w-[1680px] gap-10 px-6 py-20 md:px-12 md:py-28 lg:grid-cols-12 lg:items-center">
        <div className="lg:col-span-5">
          <h2 id="lp-carte" className={H2}>
            Nos équipes partent <em className="text-[#8fbcff]">d&apos;à côté.</em>
          </h2>
          <p className="mt-6 max-w-lg text-lg leading-relaxed text-slate-200">
            Elles partent de {teams.slice(0, -1).join(", ")} et {teams.at(-1)}. Voici les lieux que nous entretenons en ce moment.
          </p>
          <ul className="mt-8 border-b border-white/15">
            {places.filter((place) => place.site).map((place) => (
              <li key={place.city} className="border-t border-white/15">
                <button
                  type="button"
                  aria-pressed={current === place.city}
                  onMouseEnter={() => setCurrent(place.city)}
                  onMouseLeave={() => setCurrent(null)}
                  onFocus={() => setCurrent(place.city)}
                  onBlur={() => setCurrent(null)}
                  onClick={() => setCurrent(place.city)}
                  className={`flex min-h-14 w-full flex-wrap items-center justify-between gap-x-6 py-3 text-left transition-colors duration-200 ${current === place.city ? "text-[#8fbcff]" : ""} ${FOCUS} focus-visible:outline-white`}
                >
                  <span className="text-lg font-semibold">{place.site}</span>
                  <span className="text-base text-slate-300">{place.city}</span>
                </button>
              </li>
            ))}
          </ul>
          <p className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-sm text-slate-300">
            <span className="flex items-center gap-2"><span aria-hidden className="h-3 w-3 rounded-full bg-[#ffc56b]" />Équipe</span>
            <span className="flex items-center gap-2"><span aria-hidden className="h-3 w-3 rounded-full bg-[#5b9bff]" />Lieu entretenu</span>
          </p>
        </div>

        <motion.div
          aria-hidden
          className="relative -mx-6 -mb-[12%] aspect-[1000/760] lg:col-span-7 lg:mx-0 lg:mb-0"
          initial={reduced ? false : { opacity: 0, rotateX: 58, y: 90 }}
          whileInView={{ opacity: 1, rotateX: 0, y: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: 1.3, ease: [0.16, 1, 0.3, 1] }}
          style={{ transformPerspective: 1100, transformOrigin: "50% 80%" }}
        >
          <svg
            viewBox={`0 0 ${IDF_VIEW.width} ${IDF_VIEW.height}`}
            className="absolute inset-0 h-full w-full [mask-image:radial-gradient(50%_57%_at_50%_41%,#000_62%,transparent_100%)]"
          >
            {[30, 24, 18, 12, 6].map((depth) => (
              <g key={depth} transform={`translate(0 ${depth})`} fill={depth > 24 ? "#3d7ce0" : "#142a55"}>
                {idfPaths.map((area) => <path key={area.code} d={area.d} />)}
              </g>
            ))}
            {idfPaths.map((area) => (
              <path key={area.code} d={area.d} fill={ACTIVE.has(area.code) ? "#2f63b8" : "#1e3a6e"} stroke="#8fbcff" strokeOpacity="0.55" strokeWidth="2" strokeLinejoin="round" />
            ))}
          </svg>
          {places.map((place, index) => {
            const lit = current === place.city;
            const color = place.team ? "#ffc56b" : "#5b9bff";
            return (
              <div key={place.city} className="absolute" style={{ left: `${place.x}%`, top: `${place.y}%`, zIndex: lit ? 10 : Math.round(place.y) }}>
                <span className="absolute h-3 w-6 -translate-x-1/2 -translate-y-1/2 rounded-[50%] border border-white/70" />
                <span className="motion-reduce:hidden absolute -left-5 -top-2.5 h-5 w-10 animate-ping rounded-[50%] border border-white/40 [animation-duration:2.6s]" style={{ animationDelay: `${index * 0.4}s` }} />
                <motion.div
                  className="absolute bottom-0 left-0"
                  initial={reduced ? false : { y: -160, opacity: 0 }}
                  whileInView={{ y: 0, opacity: 1 }}
                  viewport={{ once: true }}
                  transition={{ type: "spring", stiffness: 190, damping: 15, delay: 0.7 + index * 0.13 }}
                >
                  <span className="absolute bottom-0 w-0.5 -translate-x-1/2 bg-white/80" style={{ height: `calc(${place.lift ?? 1} * clamp(26px, ${STEM}vw, 58px))` }} />
                  <span
                    className="absolute flex items-center transition-transform duration-200"
                    style={{ bottom: `calc(${place.lift ?? 1} * clamp(26px, ${STEM}vw, 58px) - 8px)`, transform: lit ? "scale(1.18)" : undefined, ...(place.side === "left" ? { right: -9, flexDirection: "row-reverse", transformOrigin: "100% 50%" } : { left: -9, transformOrigin: "0 50%" }) }}
                  >
                    <span className="h-[18px] w-[18px] shrink-0 rounded-full border-2 border-white" style={{ background: color, boxShadow: `0 0 18px ${color}` }}>
                      {place.team && place.site ? <span className="m-[3px] block h-2 w-2 rounded-full bg-[#1d6fe0]" /> : null}
                    </span>
                    <span className={`mx-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold sm:text-sm ${lit ? "bg-white text-[#1e3a6e]" : "bg-[#0b1730]/85 text-white"}`}>{place.city}</span>
                  </span>
                </motion.div>
              </div>
            );
          })}
        </motion.div>
      </div>
    </section>
  );
}
