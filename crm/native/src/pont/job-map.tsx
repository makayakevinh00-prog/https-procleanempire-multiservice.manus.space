import type { LiveJob } from "site/lib/live";
import { El } from "./dom";

/** Trajet en cours : la position s'ouvre dans Plans, qui suit mieux qu'une petite carte. */
export function JobMap({ j }: { j: LiveJob }) {
  if (!j.pos) return null;
  return <El tag="a" p={{ href: `https://maps.apple.com/?ll=${j.pos.join(",")}&q=${encodeURIComponent(j.cleaner ?? "Nettoyeur")}`, className: "flex h-12 items-center justify-center rounded-2xl bg-[var(--a-soft)] text-[15px] font-extrabold text-[var(--a-pri)]", children: "Voir la position dans Plans" }} />;
}
