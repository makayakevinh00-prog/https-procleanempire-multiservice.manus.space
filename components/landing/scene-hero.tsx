"use client";

import Image from "next/image";
import { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { photoFor } from "@/components/landing/photos";

/** En-tête de page : fond bleu très pâle, le texte à gauche, une vraie photo au cadre 4/3 à droite. */
export function SceneHero({ children, label }: { children: ReactNode; label?: string }) {
  const photo = photoFor(usePathname() ?? "/");
  return (
    <section aria-label={label} className="bg-[#f0f4fc] text-[#101828]">
      <div className="mx-auto grid max-w-[1400px] grid-cols-[minmax(0,1fr)] items-center gap-10 px-6 py-10 md:px-12 lg:grid-cols-2 lg:gap-16 lg:py-16">
        <div>{children}</div>
        <div className="relative aspect-[4/3] overflow-hidden rounded-[28px]">
          <Image src={photo.src} alt={photo.alt} fill priority sizes="(min-width: 1400px) 620px, (min-width: 1024px) 45vw, 100vw" className="object-cover" style={{ objectPosition: photo.position }} />
        </div>
      </div>
    </section>
  );
}
