"use client";

import Image from "next/image";
import { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { photoFor } from "@/components/landing/photos";

/** En-tête de page : le texte sur bleu nuit à gauche, une vraie photo plein cadre à droite. */
export function SceneHero({ children, label }: { children: ReactNode; label?: string }) {
  const photo = photoFor(usePathname() ?? "/");
  return (
    <section aria-label={label} className="lp-night bg-[#0b1730] text-white lg:grid lg:min-h-[36rem] lg:grid-cols-2">
      <div className="flex items-center px-6 py-12 md:px-12 lg:py-16 2xl:pl-[calc(50vw-43.75rem+3rem)]">
        <div className="w-full min-w-0">{children}</div>
      </div>
      <div className="relative aspect-[4/3] lg:aspect-auto">
          <Image src={photo.src} alt={photo.alt} fill priority sizes="(min-width: 1024px) 50vw, 100vw" className="object-cover" style={{ objectPosition: photo.position }} />
      </div>
    </section>
  );
}
