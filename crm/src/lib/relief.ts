/** Angles d'une carte qui se penche vers la souris (en degrés), à partir de la position dans la carte. */
export function inclinaison(x: number, y: number, w: number, h: number, max: number): { rx: number; ry: number } {
  if (w <= 0 || h <= 0) return { rx: 0, ry: 0 };
  const at = (v: number, size: number) => Math.max(-1, Math.min(1, (v / size) * 2 - 1));
  // « + 0 » : évite un « -0 » au centre.
  return { rx: -at(y, h) * max + 0, ry: at(x, w) * max + 0 };
}

export const objectifAtteint = (billed: number, target: number | null): boolean => target != null && target > 0 && billed >= target;

/** La fête se joue à la première visite après l'objectif atteint, puis plus jusqu'au mois suivant. */
export const feteAFaire = (billed: number, target: number | null, dejaVue: boolean): boolean => !dejaVue && objectifAtteint(billed, target);
