/**
 * Présence de PCE sur la carte de l'accueil. Villes et types de lieux seulement :
 * jamais d'adresse, de nom de particulier, de jour ni d'heure de passage.
 * x et y sont en % du cadre de lib/content/idf-map.ts.
 */
export type Place = {
  city: string;
  x: number;
  y: number;
  /** Une équipe habite ou part de cette ville. */
  team?: boolean;
  /** Type de lieu entretenu en ce moment. */
  site?: string;
  /** Côté où se pose l'étiquette. */
  side: "left" | "right";
  /** Épingle plus haute, pour que deux villes voisines ne se chevauchent pas. */
  lift?: number;
};

export const places: Place[] = [
  { city: "Pontoise", x: 33.8, y: 24.8, team: true, side: "left", lift: 1.5 },
  { city: "Herblay-sur-Seine", x: 38.4, y: 29.6, site: "Site automobile et recyclage", side: "left" },
  { city: "Goussainville", x: 60.1, y: 26.8, team: true, site: "Logement de voyageurs", side: "right", lift: 1.75 },
  { city: "Roissy-en-France", x: 63.6, y: 31, site: "Boutique d'optique", side: "right" },
  { city: "Paris", x: 51.2, y: 46.4, team: true, site: "Appartement de voyageurs", side: "right" }
];
