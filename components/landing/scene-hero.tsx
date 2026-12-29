"use client";

import Image from "next/image";
import { ReactNode, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { whenIdle } from "@/components/landing/quality";
import { ROOMS, roomFor } from "@/components/landing/rooms";

/** En-tête nuit des pages intérieures : le texte à gauche, une vraie pièce en relief à droite (dessous sur téléphone). */
export function SceneHero({ children, label, tall = false }: { children: ReactNode; label?: string; tall?: boolean }) {
  const host = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const name = roomFor(usePathname() ?? "/");

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let cancelled = false;
    let scene: { dispose: () => void } | null = null;
    const cancelStart = whenIdle(() => {
      import("@/components/landing/room-scene")
        .then(({ createRoomScene }) => {
          if (cancelled || !host.current) return;
          scene = createRoomScene(host.current, [ROOMS[name]], { onReady: () => setReady(true) });
        })
        .catch(() => {}); // Sans WebGL, la photo simple reste en place.
    });
    return () => {
      cancelStart();
      cancelled = true;
      scene?.dispose();
      setReady(false);
    };
  }, [name]);

  return (
    <section aria-label={label} className="lp-night relative isolate overflow-hidden bg-[#0b1730] text-white">
      <div className={`mx-auto grid max-w-[1680px] grid-cols-[minmax(0,1fr)] lg:grid-cols-12 ${tall ? "lg:min-h-[calc(100svh-4rem)]" : "lg:min-h-[35rem]"}`}>
        <div className="relative z-10 flex flex-col justify-center px-6 pb-8 pt-10 md:px-12 lg:col-span-7 lg:py-16">{children}</div>
        <div aria-hidden className="relative h-72 sm:h-96 lg:col-span-5 lg:h-auto">
          <div className="absolute inset-0 lg:-left-[45%] lg:[mask-image:linear-gradient(90deg,transparent_2%,rgba(0,0,0,0.35)_30%,#000_52%)]">
            <Image src={ROOMS[name].src} alt="" fill priority sizes="(min-width: 1024px) 60vw, 100vw" className="object-cover" />
            <div ref={host} className={`absolute inset-0 transition-opacity duration-1000 ${ready ? "opacity-100" : "opacity-0"}`} />
          </div>
        </div>
      </div>
    </section>
  );
}
