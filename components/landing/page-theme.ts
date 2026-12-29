export type PageTheme = "logo" | "bureau" | "logement" | "boutique" | "voiture" | "vitre" | "restaurant" | "immeuble" | "chantier" | "contact";

/** Objet 3D de l'en-tête, choisi d'après l'adresse de la page. La première règle qui correspond l'emporte. */
const rules: [RegExp, PageTheme][] = [
  [/auto(mobile)?\b/, "voiture"],
  [/vitrerie/, "vitre"],
  [/restaurant/, "restaurant"],
  [/airbnb|hotel|proprietaire|partenaire/, "logement"],
  [/chantier|remise-en-etat|realisations|services$|galerie/, "chantier"],
  [/commerce/, "boutique"],
  [/bureaux|conciergerie|equipe/, "bureau"],
  [/contact|devis|faq/, "contact"],
  [/nettoyage-|copropriete|zones/, "immeuble"]
];

export function themeFor(pathname: string): PageTheme {
  return rules.find(([pattern]) => pattern.test(pathname))?.[1] ?? "logo";
}
