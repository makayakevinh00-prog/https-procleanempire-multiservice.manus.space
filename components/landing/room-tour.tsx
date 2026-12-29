"use client";

import { useRef, useState } from "react";
import { useMotionValueEvent, useReducedMotion, useScroll } from "framer-motion";
import { FOCUS } from "@/components/landing/ui";
import { RoomView } from "@/components/landing/room-view";
import type { RoomName } from "@/components/landing/rooms";

const stops: { room: RoomName; name: string; text: string }[] = [
  { room: "entree", name: "L'entrée", text: "La première chose que l'on voit." },
  { room: "cuisine", name: "La cuisine", text: "Plans de travail, évier et sol." },
  { room: "salon", name: "Le salon", text: "Poussière, vitres, tables en verre." },
  { room: "repas", name: "La salle à manger", text: "Une table en verre sans une trace." },
  { room: "chambre", name: "La chambre", text: "Lit fait, serviettes pliées." }
];
const rooms = stops.map((stop) => stop.room);

/** Visite d'un appartement au défilement : la photo entière dans son cadre, la liste des pièces à côté. */
export function RoomTour() {
  const track = useRef<HTMLElement>(null);
  const reduce = useReducedMotion();
  const [current, setCurrent] = useState(0);
  const { scrollYProgress } = useScroll({ target: track, offset: ["start start", "end end"] });
  useMotionValueEvent(scrollYProgress, "change", (value) => {
    if (reduce) return;
    // +0,12 : le nom change au milieu du fondu entre deux pièces.
    setCurrent(Math.max(0, Math.min(stops.length - 1, Math.floor(value * stops.length + 0.12))));
  });

  const goTo = (index: number) => {
    const section = track.current;
    if (!section) return;
    if (reduce) return setCurrent(index);
    const top = section.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({ top: top + ((section.offsetHeight - window.innerHeight) * (index + 0.45)) / stops.length, behavior: "smooth" });
  };

  return (
    // La hauteur est réservée d'emblée : rien ne saute quand la visite démarre.
    <section ref={track} aria-labelledby="lp-visite" className="bg-white text-ink motion-safe:h-[420svh]">
      <div className="mx-auto grid max-w-[1680px] content-center gap-6 px-6 py-10 md:px-12 motion-safe:sticky motion-safe:top-16 motion-safe:h-[calc(100svh-4rem)] motion-safe:py-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,2.1fr)] lg:items-center lg:gap-12">
        <div className="order-2 lg:order-1">
          <h2 id="lp-visite" className="lp-serif hidden text-4xl leading-[1.04] [text-wrap:balance] lg:block xl:text-5xl">
            Un appartement prêt, <em>pièce par pièce.</em>
          </h2>
          <ol className="flex gap-1 lg:mt-8 lg:block">
            {stops.map((stop, index) => {
              const active = index === current;
              return (
                <li key={stop.room} className="flex-1">
                  <button
                    type="button"
                    onClick={() => goTo(index)}
                    aria-current={active ? "step" : undefined}
                    aria-label={stop.name}
                    className={`flex min-h-11 w-full items-center text-left lg:border-l-2 lg:py-1.5 lg:pl-5 ${active ? "lg:border-[#1d6fe0]" : "lg:border-slate-200"} ${FOCUS} focus-visible:outline-[#1d6fe0]`}
                  >
                    <span className={`h-1 w-full rounded-full lg:hidden ${index <= current ? "bg-[#1d6fe0]" : "bg-slate-200"}`} />
                    <span className="hidden lg:block">
                      <span className={`block text-xl font-bold tracking-tight transition-colors duration-300 ${active ? "text-[#1e3a6e]" : "text-[#667085]"}`}>{stop.name}</span>
                      <span className={`block text-base text-[#475467] ${active ? "" : "sr-only"}`}>{stop.text}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
          <div className="min-h-24 lg:hidden">
            <p className="lp-serif mt-3 text-4xl leading-none text-[#1e3a6e]">{stops[current].name}</p>
            <p className="mt-3 text-lg text-[#475467]">{stops[current].text}</p>
          </div>
        </div>
        <div className="order-1 lg:order-2">
          <p className="lp-serif mb-6 text-3xl leading-[1.05] [text-wrap:balance] lg:hidden">
            Un appartement prêt, <em className="text-[#1d6fe0]">pièce par pièce.</em>
          </p>
          <div className="relative -mx-6 aspect-[3/2] overflow-hidden bg-[#dbe6fc] sm:mx-auto sm:w-full sm:max-w-[calc((100svh-9rem)*1.5)] sm:rounded-2xl">
            <RoomView rooms={rooms} shown={current} track={track} sizes="(min-width: 1024px) 66vw, 100vw" />
          </div>
        </div>
      </div>
    </section>
  );
}
