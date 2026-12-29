"use client";

import { RefObject, useEffect, useRef, useState } from "react";
import { whenIdle } from "@/components/landing/quality";
import { isStaged, ROOMS, type RoomName } from "@/components/landing/rooms";

/**
 * Une ou plusieurs vraies photos en relief, dans le cadre du parent.
 * La photo simple (`shown`) reste dessous : elle s'affiche tout de suite, et suffit sans WebGL ou en mouvement réduit.
 */
export function RoomView({ rooms, shown = 0, track, priority }: { rooms: RoomName[]; shown?: number; track?: RefObject<HTMLElement | null>; priority?: boolean }) {
  const host = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const names = rooms.join(" ");

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let cancelled = false;
    let scene: { dispose: () => void } | null = null;
    let cancelIdle = () => {};
    // Rien n'est chargé tant que le visiteur n'approche pas de la photo.
    const watcher = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        watcher.disconnect();
        cancelIdle = whenIdle(() => {
          import("@/components/landing/room-scene")
            .then(({ createRoomScene }) => {
              if (cancelled || !host.current) return;
              scene = createRoomScene(host.current, names.split(" ").map((name) => ROOMS[name as RoomName]), {
                track: track?.current ?? undefined,
                onReady: () => setReady(true),
                // Appareil trop lent : on rend la photo simple, nette et immobile.
                onGiveUp: () => {
                  setReady(false);
                  window.setTimeout(() => {
                    scene?.dispose();
                    scene = null;
                  }, 750);
                }
              });
            })
            .catch(() => {});
        });
      },
      { rootMargin: "600px" }
    );
    if (host.current) watcher.observe(host.current);
    return () => {
      cancelled = true;
      watcher.disconnect();
      cancelIdle();
      scene?.dispose();
      setReady(false);
    };
  }, [names, track]);

  return (
    <>
      <picture>
        <source media="(max-width: 767px)" srcSet={ROOMS[rooms[shown]].small} />
        <img src={ROOMS[rooms[shown]].src} alt="" loading={priority ? "eager" : "lazy"} fetchPriority={priority ? "high" : undefined} decoding="async" className="absolute inset-0 h-full w-full object-cover" />
      </picture>
      <div ref={host} aria-hidden className={`absolute inset-0 transition-opacity duration-700 ${ready ? "opacity-100" : "opacity-0"}`} />
      {isStaged(rooms[shown]) ? <p className="absolute bottom-3 left-3 rounded-full bg-[#0b1730]/70 px-3 py-1 text-xs text-white">Image d&apos;illustration</p> : null}
    </>
  );
}
