"use client";

import Image from "next/image";
import Link from "next/link";
import { ReactNode, useEffect, useRef, useState } from "react";
import { Cta, FOCUS, H2, LINK } from "@/components/landing/ui";
import { siteConfig } from "@/lib/site";

const V = "/media/photos/visite";
const stops = [
  { name: "Une salle de pause", text: "Sol lavé, tables essuyées, chaises alignées avant le retour des équipes.", link: "Nettoyage de bureaux", href: "/nettoyage-bureaux", src: `${V}/bureau.webp`, alt: "Salle de pause d'une entreprise, sol lavé et tables rangées" },
  { name: "Une boutique d'optique", text: "Vitrines et présentoirs sans une trace de doigt, à l'ouverture.", link: "Nettoyage de commerces", href: "/nettoyage-commerces", src: `${V}/boutique.webp`, alt: "Espace d'accueil d'une boutique d'optique après l'entretien" },
  { name: "Un appartement parisien", text: "Entre un départ et une arrivée : lit refait, serviettes pliées, rien ne traîne.", link: "Ménage Airbnb à Paris", href: "/menage-airbnb", src: `${V}/logement.webp`, alt: "Chambre lumineuse prête pour les voyageurs" },
  { name: "Une banquette de voiture", text: "Injecteur-extracteur, siège par siège, pour les flottes et les particuliers.", link: "Nettoyage automobile", href: "/nettoyage-automobile", src: `${V}/vehicule.webp`, alt: "Un intervenant nettoie une banquette de voiture à l'injecteur-extracteur" },
  { name: "Un cockpit d'avion", text: "À la main, instrument par instrument. Ici, l'à-peu-près n'existe pas. Dans vos locaux non plus.", link: "Toutes nos réalisations", href: "/realisations", src: `${V}/avion.webp`, alt: "Mains gantées nettoyant le tableau de bord d'un avion léger" }
];

const fade = (value: number) => Math.min(1, Math.max(0, value));

/** Affiche un texte par-dessus la scène ; invisible, il ne reçoit ni clic ni tabulation. */
function show(element: HTMLElement | null, opacity: number, shift = 0) {
  if (!element) return;
  element.style.opacity = String(opacity);
  element.style.transform = `translateY(${shift}px)`;
  element.style.visibility = opacity < 0.02 ? "hidden" : "visible";
}

/**
 * Ouverture de l'accueil : l'immeuble du logo à nettoyer soi-même, puis la traversée des vrais chantiers.
 * Sans WebGL, en mouvement réduit ou sur un appareil trop lent : mêmes textes et mêmes photos, en page simple.
 */
export function Visite({ children }: { children: ReactNode }) {
  const track = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const opening = useRef<HTMLDivElement>(null);
  const game = useRef<HTMLDivElement>(null);
  const meter = useRef<HTMLSpanElement>(null);
  const percent = useRef<HTMLSpanElement>(null);
  const captions = useRef<(HTMLDivElement | null)[]>([]);
  const finale = useRef<HTMLDivElement>(null);
  const veil = useRef<HTMLDivElement>(null);
  const again = useRef<() => void>(() => {});
  const [flat, setFlat] = useState(false);
  const [ready, setReady] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (flat) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return setFlat(true);
    let cancelled = false;
    let visite: { dispose: () => void; again: () => void } | undefined;
    import("@/components/landing/visite-scene")
      .then(({ createVisite, STEPS }) => {
        if (cancelled || !track.current || !stage.current || !host.current) return;
        visite = createVisite(stage.current, host.current, track.current, stops.map((stop) => stop.src), {
          onReady: () => setReady(true),
          onTooSlow: () => setFlat(true),
          onFrame: ({ progress, photo, clean }) => {
            const leave = fade((progress - 0.015) / 0.05);
            show(opening.current, 1 - leave, -60 * leave);
            show(game.current, 1 - fade(progress / 0.03));
            if (meter.current) meter.current.style.transform = `scaleX(${clean})`;
            if (percent.current) percent.current.textContent = `${Math.round(clean * 100)} %`;
            setDone(clean === 1);
            captions.current.forEach((caption, index) => {
              const u = photo - index;
              const opacity = fade((u + 0.02) / 0.16) * fade((0.98 - u) / 0.16);
              show(caption, opacity, (u < 0.5 ? 1 : -1) * 30 * (1 - opacity));
            });
            const last = fade((progress - STEPS.finale - 0.02) / 0.06);
            show(veil.current, fade((progress - 0.1) / 0.06) * (window.innerWidth < 1024 ? 1 - last : 1));
            show(finale.current, last, 30 * (1 - last));
          }
        });
        again.current = visite.again;
      })
      .catch(() => setFlat(true));
    return () => {
      cancelled = true;
      visite?.dispose();
      setReady(false);
    };
  }, [flat]);

  const closing = (
    <>
      <h2 className={H2}>Le prochain, c&apos;est chez vous.</h2>
      <p className="mt-5 max-w-md text-lg leading-relaxed text-[#475467]">
        {siteConfig.googleRating.value}/5 sur {siteConfig.googleRating.count} avis Google. Premier essai gratuit, sur votre pire tache.
      </p>
      <div className="mt-8 flex flex-wrap items-center gap-x-7 gap-y-4">
        <Cta href={siteConfig.phoneHref}>Appeler maintenant</Cta>
        <a href="#rappel" className={`${LINK} text-[#1e3a6e] focus-visible:outline-[#1d6fe0]`}>Être rappelé</a>
      </div>
    </>
  );

  if (flat) {
    return (
      <section className="bg-[#e6eefc]">
        <div className="mx-auto max-w-[1400px] px-6 py-16 md:px-12 md:py-24">
          <div className="max-w-2xl">{children}</div>
          <ul className="mt-14 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
            {stops.map((stop) => (
              <li key={stop.href}>
                <Link href={stop.href} className={`block rounded-[28px] ${FOCUS} focus-visible:outline-[#1d6fe0]`}>
                  <span className="relative block aspect-[4/3] overflow-hidden rounded-[28px]">
                    <Image src={stop.src} alt={stop.alt} fill sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" className="object-cover" />
                  </span>
                  <span className="mt-4 block text-2xl font-bold tracking-tight text-ink">{stop.name}</span>
                  <span className="mt-1 block text-lg leading-relaxed text-[#475467]">{stop.text}</span>
                </Link>
              </li>
            ))}
          </ul>
          <div className="mt-16">{closing}</div>
        </div>
      </section>
    );
  }

  return (
    <section ref={track} data-visite className="relative h-[680svh] bg-[#e6eefc] text-ink motion-reduce:h-auto">
      <div ref={stage} className="sticky top-16 h-[calc(100svh-4rem)] touch-pan-y overflow-hidden">
        <div ref={host} aria-hidden className={`absolute inset-0 transition-opacity duration-700 ${ready ? "opacity-100" : "opacity-0"}`} />

        {/* Voile clair derrière les textes : les lames de l'allée n'y gênent pas la lecture. */}
        <div
          ref={veil}
          aria-hidden
          className="invisible pointer-events-none absolute inset-0 bg-[linear-gradient(to_top,#e6eefc_38%,rgba(230,238,252,0)_48%)] opacity-0 lg:bg-[radial-gradient(ellipse_35%_60%_at_10%_50%,#e6eefc_76%,rgba(230,238,252,0)_100%)]"
        />

        <div ref={opening} className="pointer-events-none absolute inset-0 mx-auto flex max-w-[1400px] flex-col px-6 pt-8 md:px-12 lg:justify-center lg:pb-16 lg:pt-0">
          <div className="max-w-[34rem] [&_a]:pointer-events-auto">{children}</div>
        </div>

        <div ref={game} className="pointer-events-none absolute inset-x-0 bottom-20 flex justify-center px-6 md:bottom-8 lg:justify-end lg:pl-12 lg:pr-60">
          <div className="flex w-full max-w-sm items-center gap-4 rounded-full bg-white px-5 py-3 shadow-[0_12px_30px_-16px_rgba(30,58,110,0.5)]">
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold text-[#1e3a6e]">
                {done ? (
                  "Impeccable. Vos locaux, maintenant ?"
                ) : (
                  <>
                    <span className="[@media(pointer:coarse)]:hidden">Passez la souris : l&apos;immeuble se nettoie.</span>
                    <span className="hidden [@media(pointer:coarse)]:inline">Frottez l&apos;immeuble avec le doigt.</span>
                  </>
                )}
              </span>
              <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-[#dbe6fc]">
                <span ref={meter} className="block h-full origin-left scale-x-0 rounded-full bg-[#1d6fe0]" />
              </span>
            </span>
            {done ? (
              <button type="button" onClick={() => again.current()} className={`pointer-events-auto min-h-11 whitespace-nowrap text-sm font-semibold text-[#1559bd] underline underline-offset-4 ${FOCUS} focus-visible:outline-[#1d6fe0]`}>
                Recommencer
              </button>
            ) : (
              <span ref={percent} className="w-12 text-right text-lg font-extrabold tabular-nums tracking-tight text-[#1e3a6e]">0 %</span>
            )}
          </div>
        </div>

        {stops.map((stop, index) => (
          <div
            key={stop.href}
            ref={(element) => {
              captions.current[index] = element;
            }}
            className="invisible absolute inset-x-0 bottom-24 mx-auto max-w-[1400px] px-6 opacity-0 md:px-12 lg:bottom-auto lg:top-1/2"
          >
            <div className="max-w-sm lg:-translate-y-1/2 xl:max-w-md">
              <h2 className="lp-serif text-4xl leading-[1.05] [text-wrap:balance] xl:text-6xl">{stop.name}</h2>
              <p className="mt-3 text-base leading-relaxed text-[#475467] sm:text-lg lg:mt-5">{stop.text}</p>
              <Link href={stop.href} className={`${LINK} mt-3 text-[#1e3a6e] focus-visible:outline-[#1d6fe0] lg:mt-6`}>{stop.link}</Link>
            </div>
          </div>
        ))}

        <div ref={finale} className="invisible absolute inset-0 mx-auto flex max-w-[1400px] flex-col px-6 pt-10 opacity-0 md:px-12 lg:justify-center lg:pb-16 lg:pt-0">
          <div className="max-w-[34rem]">{closing}</div>
        </div>
      </div>
    </section>
  );
}
