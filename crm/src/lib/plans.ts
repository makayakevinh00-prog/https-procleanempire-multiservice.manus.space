/** Formules des conciergeries et propriétaires, en euros TTC. Changer le prix du mois ou la remise ici ET dans Stripe (les deux doivent être égaux). */
const MOIS = 99;
/** Remise de la formule annuelle sur douze mois, en %. Le prix de l'année s'en déduit toujours. */
export const REMISE_ANNUELLE = 15;
const centimes = (x: number) => Math.round(x * 100) / 100;
export const PLANS = {
  mensuel: { lookup: "proclean_partner_monthly", euros: MOIS, interval: "month" },
  annuel: { lookup: "proclean_partner_yearly", euros: centimes(MOIS * 12 * (1 - REMISE_ANNUELLE / 100)), interval: "year" },
} as const;
export const SANS_REMISE = MOIS * 12;
export type Plan = keyof typeof PLANS;
/** Formule reçue d'un formulaire : tout ce qui n'est pas « annuel » est mensuel. */
export const planOf = (v: unknown): Plan =>
  v === "annuel" ? "annuel" : "mensuel";
/** 99 € ; 1 009,80 €. */
export const prix = (n: number) =>
  `${n.toLocaleString("fr-FR", { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 })} €`;
