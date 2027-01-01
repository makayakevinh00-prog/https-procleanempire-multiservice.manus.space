"use client";

import Image from "next/image";
import Link from "next/link";
import { ReactNode, useEffect, useRef, useState } from "react";
import { Cta, FOCUS, H2, LINK } from "@/components/landing/ui";
import { siteConfig } from "@/lib/site";

const V = "/media/photos/visite";
const stops = [
  { name: "Vos vitrines", text: "Présentoirs, étagères et vitrages nets avant l'ouverture du magasin.", link: "Nettoyage de commerces", href: "/nettoyage-commerces", src: `${V}/vitrine.webp`, alt: "Un intervenant en tenue ProClean Empire nettoie une vitrine" },
  { name: "Vos bureaux", text: "Des espaces de travail prêts avant l'arrivée de vos équipes, à la fréquence que vous fixez.", link: "Nettoyage de bureaux", href: "/nettoyage-bureaux", src: `${V}/bureau-canape.webp`, alt: "Bureau entretenu : parquet propre, canapé gris et armoire" },
  { name: "Vos véhicules de société", text: "Votre flotte nettoyée sur votre parking, sans immobiliser vos collaborateurs.", link: "Entretien de flottes", href: "/nettoyage-automobile", src: `${V}/bmw.webp`, alt: "Intérieur d'un véhicule propre : volant en cuir, compteurs et console" },
  { name: "Votre parc locatif", text: "Conciergeries et gestionnaires : vos logements prêts entre deux séjours, avec un seul planning et une facture mensuelle.", link: "Solution conciergeries", href: "/menage-airbnb", src: `${V}/appartement.webp`, alt: "Logement en location courte durée prêt pour le prochain séjour, parquet clair et verrière noire" },
  { name: "Vos sanitaires", text: "La pièce que vos clients et vos équipes jugent en premier. Nettoyée et désinfectée à chaque passage.", link: "Demander un devis", href: "#devis", src: `${V}/sanitaires-blancs.webp`, alt: "Sanitaires blancs et propres, lavabo et sol nets" },
  { name: "Vos avions", text: "Cockpit, sièges et carrosserie, à la main et en hangar. La même rigueur que dans vos locaux.", link: "Toutes nos réalisations", href: "/realisations", src: `${V}/avion.webp`, alt: "Mains gantées nettoyant le tableau de bord d'un avion léger" }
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
 * Ouverture de l'accueil : l'immeuble du logo, qui tourne quand on le touche, puis la traversée des vrais chantiers.
 * Sans WebGL, en mouvement réduit ou sur un appareil trop lent : mêmes textes et mêmes photos, en page simple.
 */
export function Visite({ children }: { children: ReactNode }) {
  const track = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const opening = useRef<HTMLDivElement>(null);
  const game = useRef<HTMLDivElement>(null);
  const captions = useRef<(HTMLDivElement | null)[]>([]);
  const finale = useRef<HTMLDivElement>(null);
  const [flat, setFlat] = useState(false);
  const [ready, setReady] = useState(false);
  const [played, setPlayed] = useState(false);

  useEffect(() => {
    if (flat) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return setFlat(true);
    let cancelled = false;
    let visite: { dispose: () => void } | undefined;
    import("@/components/landing/visite-scene")
      .then(({ createVisite, STEPS }) => {
        if (cancelled || !track.current || !stage.current || !host.current) return;
        visite = createVisite(stage.current, host.current, track.current, stops.map((stop) => stop.src), {
          onReady: () => setReady(true),
          onTooSlow: () => setFlat(true),
          onFrame: ({ progress, photo, touched }) => {
            const leave = fade((progress - 0.035) / 0.08);
            show(opening.current, 1 - leave, -60 * leave);
            show(game.current, 1 - fade(progress / 0.03));
            if (touched) setPlayed(true);
            captions.current.forEach((caption, index) => {
              const u = photo - index;
              const opacity = fade((u + 0.02) / 0.16) * fade((0.98 - u) / 0.16);
              show(caption, opacity, (u < 0.5 ? 1 : -1) * 30 * (1 - opacity));
            });
            const last = fade((progress - STEPS.finale - 0.02) / 0.06);
            show(finale.current, last, 30 * (1 - last));
          }
        });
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
      <h2 className={H2}>Le prochain site, c&apos;est le vôtre.</h2>
      <p className="mt-4 max-w-md text-base sm:text-lg lg:mt-5 leading-relaxed text-slate-200">
        {siteConfig.googleRating.value}/5 sur {siteConfig.googleRating.count} avis Google. Premier essai gratuit, dans vos locaux.
      </p>
      <div className="mt-5 flex lg:mt-8 flex-wrap items-center gap-x-7 gap-y-4">
        <Cta light href={siteConfig.phoneHref}>Appeler maintenant</Cta>
        <a href="#rappel" className={`${LINK} text-white focus-visible:outline-white`}>Être rappelé</a>
      </div>
    </>
  );

  if (flat) {
    return (
      <section className="lp-night bg-[#0b1730] text-white">
        <div className="mx-auto max-w-[1400px] px-6 py-16 md:px-12 md:py-24">
          <div className="max-w-2xl">{children}</div>
          <ul className="mt-14 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
            {stops.map((stop) => (
              <li key={stop.name}>
                <Link href={stop.href} className={`block rounded-[28px] ${FOCUS} focus-visible:outline-white`}>
                  <span className="relative block aspect-[4/3] overflow-hidden rounded-[28px]">
                    <Image src={stop.src} alt={stop.alt} fill sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" className="object-cover" />
                  </span>
                  <span className="mt-4 block text-2xl font-bold tracking-tight">{stop.name}</span>
                  <span className="mt-1 block text-lg leading-relaxed text-slate-200">{stop.text}</span>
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
    <section ref={track} data-visite className="relative h-[760svh] bg-[#0b1730] text-white motion-reduce:h-auto">
      <div ref={stage} className="sticky top-16 h-[calc(100svh-4rem)] touch-pan-y overflow-hidden">
        {/* Le texte vit sur le bleu nuit (à gauche, ou en haut sur téléphone), la 3D sur le clair. */}
        <div aria-hidden className="absolute inset-x-0 bottom-0 top-1/2 bg-[#f3f7fe] lg:left-[42%] lg:top-0" />
        <div ref={host} aria-hidden className={`absolute inset-x-0 bottom-16 top-1/2 md:bottom-0 lg:left-[42%] lg:top-0 transition-opacity duration-700 ${ready ? "opacity-100" : "opacity-0"}`} />

        <div ref={opening} className="pointer-events-none lp-night absolute inset-x-0 top-0 flex h-1/2 flex-col justify-center px-6 md:px-12 lg:h-full lg:w-[42%] lg:pr-10 2xl:pl-[calc(50vw-43.75rem+3rem)]">
          <div className="max-w-[34rem] [&_a]:pointer-events-auto">{children}</div>
        </div>

        <div ref={game} className="pointer-events-none absolute inset-x-0 bottom-[4.75rem] flex justify-center px-6 md:bottom-8 lg:left-[42%] lg:justify-start lg:pl-10">
          <p className={`rounded-full bg-white px-5 py-3 text-sm font-semibold text-[#1e3a6e] shadow-[0_12px_30px_-16px_rgba(30,58,110,0.5)] transition-opacity duration-500 ${played ? "opacity-0" : "opacity-100"}`}>
            Touchez-le, il tourne.
          </p>
        </div>

        {stops.map((stop, index) => (
          <div
            key={stop.name}
            ref={(element) => {
              captions.current[index] = element;
            }}
            className="invisible opacity-0 lp-night absolute inset-x-0 top-0 flex h-1/2 flex-col justify-center px-6 md:px-12 lg:h-full lg:w-[42%] lg:pr-10 2xl:pl-[calc(50vw-43.75rem+3rem)]"
          >
            <div className="max-w-md">
              <h2 className="lp-serif text-4xl leading-[1.05] [text-wrap:balance] xl:text-6xl">{stop.name}</h2>
              <p className="mt-3 text-base leading-relaxed text-slate-200 sm:text-lg lg:mt-5">{stop.text}</p>
              <Link href={stop.href} className={`${LINK} mt-3 text-white focus-visible:outline-white lg:mt-6`}>{stop.link}</Link>
            </div>
          </div>
        ))}

        <div ref={finale} className="invisible opacity-0 lp-night absolute inset-x-0 top-0 flex h-1/2 flex-col justify-center px-6 md:px-12 lg:h-full lg:w-[42%] lg:pr-10 2xl:pl-[calc(50vw-43.75rem+3rem)]">
          <div className="max-w-[34rem]">{closing}</div>
        </div>
      </div>
    </section>
  );
}
