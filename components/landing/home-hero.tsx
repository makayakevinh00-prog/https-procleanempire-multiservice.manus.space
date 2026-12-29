import { ReactNode } from "react";
import { RoomView } from "@/components/landing/room-view";

/** Ouverture de l'accueil : le titre, et l'équipe en plein travail. */
export function HomeHero({ children }: { children: ReactNode }) {
  return (
    <section className="lp-night bg-[#0b1730] text-white">
      <div className="grid grid-cols-[minmax(0,1fr)] lg:min-h-[calc(100svh-4rem)] lg:grid-cols-2">
        <div className="flex flex-col px-6 pb-10 pt-10 md:px-12 lg:pb-8 lg:pt-12 2xl:pl-[max(3rem,calc(50vw-52rem))]">{children}</div>
        <div role="img" aria-label="Un membre de l'équipe nettoie une vitrine en verre à la microfibre" className="relative aspect-[4/3] self-center overflow-hidden lg:mr-12 lg:rounded-2xl">
          <RoomView rooms={["equipe"]} priority sizes="(min-width: 1024px) 50vw, 100vw" />
        </div>
      </div>
    </section>
  );
}
