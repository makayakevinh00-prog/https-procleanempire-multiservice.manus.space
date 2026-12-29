"use client";

import Image from "next/image";
import { ReactNode, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { FOCUS } from "@/components/landing/ui";
import { whenIdle } from "@/components/landing/quality";
import type { WipeScene } from "@/components/landing/wipe-scene";

/** Ouverture plein écran : un sol à essuyer en 3D derrière le texte. Sans WebGL, une photo de l'équipe prend sa place. */
export function CleanStage({ children }: { children: ReactNode }) {
  const host = useRef<HTMLDivElement>(null);
  const scene = useRef<WipeScene | null>(null);
  const [percent, setPercent] = useState(0);
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");

  useEffect(() => {
    let cancelled = false;
    const cancelStart = whenIdle(() => void import("@/components/landing/wipe-scene")
      .then(({ createWipeScene }) => {
        if (cancelled || !host.current) return;
        scene.current = createWipeScene(host.current, {
          reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
          onProgress: setPercent,
          onReady: () => setStatus("ready")
        });
      })
      .catch(() => {
        if (!cancelled) setStatus("failed");
      }));
    return () => {
      cancelled = true;
      cancelStart();
      scene.current?.dispose();
      scene.current = null;
    };
  }, []);

  const done = percent === 100;
  return (
    <section className="relative isolate min-h-[calc(100svh-4rem)] overflow-hidden bg-[#0b1730] text-white">
      {status === "failed" ? (
        <Image src="/media/photos/landing/equipe-vitrine.webp" alt="" fill sizes="100vw" className="object-cover opacity-40" />
      ) : (
        <div ref={host} className={`absolute inset-x-0 bottom-0 h-[30rem] transition-opacity lg:inset-0 lg:h-auto duration-1000 ${status === "ready" ? "opacity-100" : "opacity-0"}`} />
      )}
      {/* Voile : le texte reste lisible quel que soit l'état du sol. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[30rem] bg-[linear-gradient(180deg,#0b1730_0%,rgba(11,23,48,0)_26%)] lg:inset-0 lg:h-auto lg:bg-[linear-gradient(90deg,#0b1730_24%,rgba(11,23,48,0.72)_42%,rgba(11,23,48,0)_60%)]"
      />

      <div className="pointer-events-none relative mx-auto flex max-w-[1680px] flex-col px-6 pb-[27rem] pt-10 md:px-12 lg:min-h-[calc(100svh-4rem)] lg:pb-8 lg:pt-12 [&_a]:pointer-events-auto [&_button]:pointer-events-auto">
        {children}
        {status === "ready" && !done ? (
          <div className="absolute bottom-6 left-6 flex items-center gap-4 lg:bottom-24 lg:left-auto lg:right-12">
            <p className="text-sm font-semibold text-white [text-shadow:0_1px_8px_#0b1730]">Essuyez le sol</p>
            <div aria-hidden className="h-2 w-28 overflow-hidden rounded-full bg-white/25 sm:w-40">
              <div className="h-full origin-left rounded-full bg-[#8fbcff] transition-transform duration-300" style={{ transform: `scaleX(${Math.min(percent / 50, 1)})` }} />
            </div>
          </div>
        ) : null}
        <AnimatePresence>
          {done ? (
            <motion.div
              role="status"
              initial={{ opacity: 0, y: 60, rotateX: -50 }}
              animate={{ opacity: 1, y: 0, rotateX: 0 }}
              exit={{ opacity: 0, y: 20 }}
              transition={{ type: "spring", stiffness: 160, damping: 18, delay: 0.5 }}
              style={{ transformPerspective: 900 }}
              className="absolute inset-x-6 bottom-6 rounded-[1.25rem] bg-white p-6 text-ink shadow-2xl lg:bottom-24 lg:left-auto lg:right-12 lg:max-w-md"
            >
              <p className="text-2xl font-extrabold tracking-tight text-[#1e3a6e]">Voilà. Imaginez maintenant vos locaux.</p>
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <a href="#devis" className={`inline-flex min-h-11 items-center rounded-full bg-[#1e3a6e] px-5 text-sm font-semibold text-white hover:bg-[#17305c] ${FOCUS} focus-visible:outline-[#1d6fe0]`}>
                  Demander mon essai gratuit
                </a>
                <button type="button" onClick={() => scene.current?.reset()} className={`min-h-11 px-3 text-sm font-semibold text-[#475467] underline underline-offset-4 ${FOCUS} focus-visible:outline-[#1d6fe0]`}>
                  Recommencer
                </button>
              </div>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>
    </section>
  );
}
