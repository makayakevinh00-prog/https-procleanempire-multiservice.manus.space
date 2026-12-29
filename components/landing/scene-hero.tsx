"use client";

import { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { RoomView } from "@/components/landing/room-view";
import { roomFor, ROOMS } from "@/components/landing/rooms";

/** En-tête nuit : le texte à gauche, une photo en relief à droite (dessous sur téléphone). */
export function SceneHero({ children, label, tall = false }: { children: ReactNode; label?: string; tall?: boolean }) {
  const room = roomFor(usePathname() ?? "/");
  return (
    <section aria-label={label} className="lp-night relative isolate overflow-hidden bg-[#0b1730] text-white">
      <div className={`grid grid-cols-[minmax(0,1fr)] lg:grid-cols-2 ${tall ? "lg:min-h-[calc(100svh-4rem)]" : "lg:min-h-[35rem]"}`}>
        <div className="flex flex-col justify-center px-6 pb-10 pt-10 md:px-12 lg:py-16 2xl:pl-[max(3rem,calc(50vw-50rem))]">{children}</div>
        <div className={`relative self-center overflow-hidden lg:mr-12 lg:rounded-2xl ${ROOMS[room].aspect === 1 ? "aspect-square w-full lg:max-w-[31rem] lg:justify-self-end" : "aspect-[4/3]"}`}>
          <RoomView rooms={[room]} priority sizes="(min-width: 1024px) 50vw, 100vw" />
        </div>
      </div>
    </section>
  );
}
