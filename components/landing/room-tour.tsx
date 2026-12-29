"use client";

import Image from "next/image";
import { ReactNode, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion, useScroll, useTransform } from "framer-motion";
import { FOCUS } from "@/components/landing/ui";
import { whenIdle } from "@/components/landing/quality";
import { ROOMS, type RoomName } from "@/components/landing/rooms";

const stops: { room: RoomName; name: string; text: string }[] = [
  { room: "entree", name: "L'entrée", text: "La première chose que l'on voit." },
  { room: "cuisine", name: "La cuisine", text: "Plans de travail, évier et sol." },
  { room: "salon", name: "Le salon", text: "Poussière, vitres, tables en verre." },
  { room: "chambre", name: "La chambre", text: "Lit fait, serviettes pliées." },
  { room: "boutique", name: "La boutique", text: "Prête avant l'ouverture." }
];

/** Ouverture : le titre posé sur une vraie photo, puis la visite pièce par pièce au défilement. */
export function RoomTour({ children }: { children: ReactNode }) {
  const track = useRef<HTMLElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<"photo" | "ready">("photo");
  const [current, setCurrent] = useState(0);
  const reduce = useReducedMotion();
  const { scrollY } = useScroll();
  const opacity = useTransform(scrollY, [40, 420], [1, 0]);
  const visibility = useTransform(opacity, (value) => (value < 0.02 ? "hidden" : "visible"));
  const tourOpacity = useTransform(scrollY, [300, 520], [0, 1]);
  const tourVisibility = useTransform(tourOpacity, (value) => (value < 0.02 ? "hidden" : "visible"));
  const y = useTransform(scrollY, [0, 420], [0, -90]);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let cancelled = false;
    let scene: { dispose: () => void } | null = null;
    const cancelStart = whenIdle(() => {
      import("@/components/landing/room-scene")
        .then(({ createRoomScene }) => {
          if (cancelled || !host.current || !track.current) return;
          scene = createRoomScene(
            host.current,
            stops.map((stop) => ROOMS[stop.room]),
            { track: track.current, onRoom: setCurrent, onReady: () => setStatus("ready") }
          );
        })
        .catch(() => {}); // Sans WebGL : la photo reste, sans visite.
    });
    return () => {
      cancelled = true;
      cancelStart();
      scene?.dispose();
    };
  }, []);

  const goTo = (index: number) => {
    const section = track.current;
    if (!section) return;
    const travel = section.offsetHeight - window.innerHeight;
    window.scrollTo({ top: section.offsetTop + (travel * (index + 0.45)) / stops.length, behavior: "smooth" });
  };

  const live = status === "ready";
  const fade = live && !reduce ? { opacity, y, visibility } : undefined;
  return (
    // La hauteur est réservée d'emblée : rien ne saute quand la visite démarre.
    <section ref={track} aria-label="Visite de lieux préparés par nos équipes" className="lp-night relative bg-[#0b1730] text-white motion-safe:h-[520svh]">
      <div className="relative isolate min-h-[calc(100svh-4rem)] overflow-hidden motion-safe:sticky motion-safe:top-16 motion-safe:h-[calc(100svh-4rem)]">
        <Image src={ROOMS.entree.src} alt="" fill priority sizes="100vw" className="object-cover" />
        <div ref={host} aria-hidden className={`absolute inset-0 transition-opacity duration-1000 ${live ? "opacity-100" : "opacity-0"}`} />

        {/* Voile du titre : il s'efface avec lui et laisse la photo entière. */}
        <motion.div
          aria-hidden
          style={fade ? { opacity } : undefined}
          className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(11,23,48,0.86)_0%,rgba(11,23,48,0.74)_70%,rgba(11,23,48,0.5)_100%)] lg:bg-[linear-gradient(90deg,rgba(11,23,48,0.94)_18%,rgba(11,23,48,0.72)_44%,rgba(11,23,48,0)_72%)]"
        />
        <motion.div style={fade} className="relative mx-auto flex h-full max-w-[1680px] flex-col px-6 pb-8 pt-8 md:px-12 lg:min-h-[calc(100svh-4rem)] lg:pt-12">
          {children}
          {live ? <p className="mt-4 hidden text-sm font-semibold text-white lg:absolute lg:bottom-10 lg:right-60 lg:mt-0 lg:block">Faites défiler pour visiter ↓</p> : null}
        </motion.div>

        {live ? (
          <motion.div style={{ opacity: tourOpacity, visibility: tourVisibility }} className="pointer-events-none absolute inset-x-0 bottom-0 bg-[linear-gradient(0deg,rgba(11,23,48,0.88),rgba(11,23,48,0))] px-6 pb-24 pt-28 md:px-12 md:pb-8">
            <TourCaption index={current} />
            <nav aria-label="Pièces de la visite" className="pointer-events-auto mx-auto mt-5 flex max-w-[1680px] items-center gap-1">
              {stops.map((stop, index) => (
                <button
                  key={stop.room}
                  type="button"
                  onClick={() => goTo(index)}
                  aria-label={stop.name}
                  aria-current={index === current ? "step" : undefined}
                  className={`group flex min-h-11 flex-1 flex-col justify-center gap-2 text-left text-sm font-semibold md:max-w-44 ${FOCUS} focus-visible:outline-white`}
                >
                  <span className={`h-[3px] w-full rounded-full transition-colors duration-300 ${index <= current ? "bg-white" : "bg-white/35 group-hover:bg-white/60"}`} />
                  <span className={`hidden transition-colors md:block ${index === current ? "text-white" : "text-white/75"}`}>{stop.name}</span>
                </button>
              ))}
              <a href="#garanties" className={`ml-4 hidden min-h-11 items-center whitespace-nowrap text-sm font-semibold underline underline-offset-4 md:ml-auto md:inline-flex md:pr-40 ${FOCUS} focus-visible:outline-white`}>
                Passer la visite
              </a>
            </nav>
          </motion.div>
        ) : null}
      </div>
    </section>
  );
}

/** Nom de la pièce, en grand : il prend la place du titre dès que l'on avance. */
function TourCaption({ index }: { index: number }) {
  return (
    <div className="mx-auto min-h-28 max-w-[1680px]" aria-live="polite">
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={index} initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -16 }} transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}>
          <p className="lp-serif text-5xl leading-none sm:text-7xl">{stops[index].name}</p>
          <p className="mt-3 text-lg text-slate-100 sm:text-xl">{stops[index].text}</p>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
