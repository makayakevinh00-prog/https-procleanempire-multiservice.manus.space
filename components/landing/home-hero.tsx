import { ReactNode } from "react";
import { RoomView } from "@/components/landing/room-view";

/** Ouverture de l'accueil : le titre à gauche, une grande photo nette bord à bord à droite. */
export function HomeHero({ children }: { children: ReactNode }) {
  return (
    <section className="lp-night bg-[#0b1730] text-white">
      <div className="grid grid-cols-[minmax(0,1fr)] lg:min-h-[min(calc(100svh-4rem),56rem)] lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div className="flex flex-col justify-center px-6 pb-10 pt-10 md:px-12 lg:py-12 lg:pr-10">{children}</div>
        <div role="img" aria-label="Une personne nettoie la table en verre d'un salon à la microfibre" className="relative aspect-[3/2] overflow-hidden lg:aspect-auto">
          <RoomView rooms={["menageSalon"]} priority sizes="(min-width: 1024px) 58vw, 100vw" />
        </div>
      </div>
    </section>
  );
}
