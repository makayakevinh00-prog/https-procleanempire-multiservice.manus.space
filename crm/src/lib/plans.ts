/** Formules des conciergeries et propriétaires, en euros TTC. L'année vaut douze mois : changer ici ET dans Stripe (les deux doivent être égaux). */
export const PLANS = {
  mensuel: { lookup: "proclean_partner_monthly", euros: 99, interval: "month" },
  annuel: { lookup: "proclean_partner_yearly", euros: 1188, interval: "year" },
} as const;
export type Plan = keyof typeof PLANS;
/** Formule reçue d'un formulaire : tout ce qui n'est pas « annuel » est mensuel. */
export const planOf = (v: unknown): Plan =>
  v === "annuel" ? "annuel" : "mensuel";
