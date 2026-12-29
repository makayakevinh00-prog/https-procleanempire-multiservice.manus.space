"use client";

import { ReactNode, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { whenIdle } from "@/components/landing/quality";
import { themeFor } from "@/components/landing/page-theme";

/** En-tête nuit des pages intérieures : le texte à gauche, l'objet 3D de la page à droite (dessous sur téléphone). */
export function SceneHero({ children, label, tall = false }: { children: ReactNode; label?: string; tall?: boolean }) {
  const host = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const theme = themeFor(usePathname() ?? "/");

  useEffect(() => {
    let cancelled = false;
    let scene: { dispose: () => void } | null = null;
    const cancelStart = whenIdle(() => {
      import("@/components/landing/page-scene")
        .then(({ createPageScene }) => {
          if (cancelled || !host.current) return;
          scene = createPageScene(host.current, theme, window.matchMedia("(prefers-reduced-motion: reduce)").matches, () => setReady(true));
        })
        .catch(() => {}); // Sans WebGL, l'en-tête reste un aplat nuit parfaitement lisible.
    });
    return () => {
      cancelStart();
      cancelled = true;
      scene?.dispose();
      setReady(false);
    };
  }, [theme]);

  return (
    <section aria-label={label} className="lp-night relative isolate overflow-hidden bg-[#0b1730] bg-[radial-gradient(60%_80%_at_78%_45%,#1e3a6e_0%,#0b1730_70%)] text-white">
      <div className={`mx-auto grid max-w-[1680px] grid-cols-[minmax(0,1fr)] lg:grid-cols-12 ${tall ? "lg:min-h-[calc(100svh-4rem)]" : "lg:min-h-[35rem]"}`}>
        <div className="relative z-10 flex flex-col justify-center px-6 pb-4 pt-10 md:px-12 lg:col-span-7 lg:py-16">{children}</div>
        <div aria-hidden className="relative h-64 sm:h-80 lg:col-span-5 lg:h-auto">
          <div ref={host} className={`absolute inset-0 transition-opacity duration-1000 lg:-left-[30%] lg:[mask-image:linear-gradient(90deg,transparent_4%,#000_34%)] ${ready ? "opacity-100" : "opacity-0"}`} />
        </div>
      </div>
    </section>
  );
}
