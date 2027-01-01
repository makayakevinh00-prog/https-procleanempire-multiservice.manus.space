/**
 * Photo d'en-tête de chaque page. Charte PCE : de vraies photos d'intervention,
 * jamais d'image inventée ni de montage, toutes au même cadre (4/3).
 */
export type Photo = { src: string; alt: string; position?: string };

const L = "/media/photos/landing";
const T = "/media/photos/terrain";

export const PHOTOS = {
  equipe: { src: `${L}/equipe-vitrine.webp`, alt: "Un intervenant en tenue ProClean Empire nettoie une vitrine à la microfibre", position: "22% 50%" },
  bureau: { src: "/media/photos/visite/bureau-canape.webp", alt: "Bureau entretenu : parquet propre, canapé gris et armoire" },
  sanitaires: { src: `${L}/sanitaires-blancs.webp`, alt: "Sanitaires blancs et propres, lavabo et sol nets" },
  boutique: { src: `${L}/boutique-accueil.webp`, alt: "Espace d'accueil d'une boutique d'optique après l'entretien" },
  presentoirs: { src: `${L}/boutique-presentoirs.webp`, alt: "Présentoirs et étagères d'une boutique d'optique" },
  chambre: { src: `${L}/appart-chambre-fenetres.webp`, alt: "Chambre lumineuse prête pour les voyageurs, lit refait et serviettes pliées" },
  table: { src: `${L}/table-fleurs.webp`, alt: "Table en verre nettoyée, fleurs et coupelle en place", position: "50% 60%" },
  parquet: { src: `${L}/sol-chambre.webp`, alt: "Parquet propre et brillant dans une pièce vide", position: "50% 70%" },
  vehicule: { src: `${T}/siege-auto-aspiration.webp`, alt: "Nettoyage d'une banquette de voiture à l'injecteur-extracteur", position: "50% 22%" },
  tapis: { src: `${T}/tapis-coffre-brossage.webp`, alt: "Brossage d'un tapis de coffre à la brosse électrique", position: "50% 52%" }
} satisfies Record<string, Photo>;

/** La première règle qui correspond à l'adresse l'emporte. */
const rules: [RegExp, Photo][] = [
  [/auto(mobile)?\b/, PHOTOS.vehicule],
  [/vitrerie/, PHOTOS.equipe],
  [/restaurant/, PHOTOS.table],
  [/airbnb|hotel|proprietaire|partenaire/, PHOTOS.chambre],
  [/chantier|remise-en-etat/, PHOTOS.parquet],
  [/desinfection/, PHOTOS.sanitaires],
  [/commerce|conciergerie/, PHOTOS.boutique],
  [/bureaux|regulier|copropriete|parties-communes/, PHOTOS.bureau],
  [/realisations|galerie|videos/, PHOTOS.tapis]
];

export function photoFor(pathname: string): Photo {
  return rules.find(([pattern]) => pattern.test(pathname))?.[1] ?? PHOTOS.equipe;
}
