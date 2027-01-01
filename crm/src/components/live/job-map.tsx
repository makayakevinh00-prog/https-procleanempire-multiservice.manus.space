"use client";

import "leaflet/dist/leaflet.css";
import { useEffect, useRef } from "react";
import type { LiveJob } from "@/lib/live";

/** Carte du trajet en cours. L'application iPhone a la sienne (native/src/pont/job-map.tsx). */
export function JobMap({ j }: { j: LiveJob }) {
  const box = useRef<HTMLDivElement>(null);
  const state = useRef<{ map: any; L: any; layer: any; fitted: boolean } | null>(null);
  useEffect(() => {
    let dead = false;
    (async () => {
      const L = (await import("leaflet")).default;
      if (dead || !box.current || state.current) return;
      const map = L.map(box.current, { zoomControl: true, attributionControl: true, scrollWheelZoom: false });
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "© OpenStreetMap" }).addTo(map);
      state.current = { map, L, layer: L.layerGroup().addTo(map), fitted: false };
      draw();
    })();
    return () => { dead = true; state.current?.map.remove(); state.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const draw = () => {
    const s = state.current; if (!s) return;
    const { L, map, layer } = s;
    layer.clearLayers();
    const pts: [number, number][] = [];
    if (j.trail.length > 1) L.polyline(j.trail, { color: "#1d6fe0", weight: 4, opacity: 0.75 }).addTo(layer);
    if (j.dest) { pts.push(j.dest); L.circleMarker(j.dest, { radius: 9, color: "#fff", weight: 3, fillColor: "#1e3a6e", fillOpacity: 1 }).addTo(layer).bindTooltip(j.agent ? "Site" : "Logement", { direction: "top" }); }
    if (j.pos) { pts.push(j.pos); L.circleMarker(j.pos, { radius: 10, color: "#fff", weight: 3, fillColor: "#1d6fe0", fillOpacity: 1 }).addTo(layer).bindTooltip(j.cleaner ?? "Nettoyeur", { direction: "top", permanent: true }); }
    if (!pts.length) return;
    if (pts.length === 1) { if (!s.fitted) map.setView(pts[0], 14); }
    else map.fitBounds(L.latLngBounds(pts), { padding: [36, 36], maxZoom: 15, animate: s.fitted });
    s.fitted = true;
  };
  useEffect(draw); // à chaque nouvelle position
  return <div ref={box} className="h-64 w-full overflow-hidden rounded-2xl" role="img" aria-label={`Carte du trajet vers ${j.title}`} />;
}
