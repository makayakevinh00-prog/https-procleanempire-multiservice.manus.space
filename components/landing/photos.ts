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
  cockpit: { src: "/media/photos/visite/avion.webp", alt: "Nettoyage à la microfibre d'un tableau de bord d'avion" },
  avion: { src: `${T}/avion-polissage.webp`, alt: "Un intervenant ganté lustre la dérive d'un avion léger", position: "50% 20%" },
  bmw: { src: "/media/photos/visite/bmw.webp", alt: "Poste de conduite d'une voiture de société après nettoyage" },
  parc: { src: `${L}/appart-salon-large.webp`, alt: "Grand salon lumineux d'un logement en location, prêt pour l'arrivée" },
  salon: { src: `${L}/appart-salle-a-manger.webp`, alt: "Salle à manger lumineuse, table en verre sans trace" },
  vehicule: { src: `${T}/siege-auto-aspiration.webp`, alt: "Nettoyage d'une banquette de voiture à l'injecteur-extracteur", position: "50% 22%" },
  tapis: { src: `${T}/tapis-coffre-brossage.webp`, alt: "Brossage d'un tapis de coffre à la brosse électrique", position: "50% 52%" }
} satisfies Record<string, Photo>;

/** La première règle qui correspond à l'adresse l'emporte. */
const rules: [RegExp, Photo][] = [
  [/^\/services$/, PHOTOS.vehicule],
  [/auto(mobile)?\b/, PHOTOS.bmw],
  [/vitrerie|equipe/, PHOTOS.equipe],
  [/contact|devis/, PHOTOS.bureau],
  [/faq/, PHOTOS.sanitaires],
  [/a-propos|blog$/, PHOTOS.cockpit],
  [/zones/, PHOTOS.parc],
  [/restaurant/, PHOTOS.table],
  [/airbnb|hotel/, PHOTOS.chambre],
  [/proprietaire|partenaire/, PHOTOS.parc],
  [/conciergerie/, PHOTOS.salon],
  [/chantier|remise-en-etat/, PHOTOS.parquet],
  [/desinfection/, PHOTOS.sanitaires],
  [/commerce/, PHOTOS.presentoirs],
  [/bureaux|regulier|copropriete|parties-communes/, PHOTOS.bureau],
  [/realisations/, PHOTOS.avion],
  [/galerie/, PHOTOS.cockpit],
  [/videos/, PHOTOS.tapis],
  [/seine-saint-denis|cergy|osny|eragny|vaureal|jouy/, PHOTOS.bureau],
  [/paris|saint-ouen/, PHOTOS.parc]
];

export function photoFor(pathname: string): Photo {
  return rules.find(([pattern]) => pattern.test(pathname))?.[1] ?? PHOTOS.equipe;
}

/** Trois photos montrées sous l'en-tête, selon l'activité, sans répéter celle de l'en-tête (`hero`). */
export function photoSetFor(activity: string, hero?: string): Photo[] {
  const set: Photo[] = /airbnb|hotel/.test(activity)
    ? [{ src: `${L}/appart-salon-canape.webp`, alt: "Salon d'angle, canapé blanc et table basse en verre" }, PHOTOS.salon, { src: `${L}/appart-cuisine.webp`, alt: "Cuisine blanche ouverte sur le séjour" }]
    : /auto|vehicule/.test(activity)
      ? [PHOTOS.vehicule, { src: "/media/photos/interieur-auto-apres.webp", alt: "Habitacle d'un véhicule après nettoyage" }, { src: "/media/photos/banquette-arriere-apres.webp", alt: "Banquette arrière après nettoyage" }]
      : [PHOTOS.presentoirs, PHOTOS.sanitaires, PHOTOS.parquet, PHOTOS.bureau];
  return set.filter((photo) => photo.src !== hero).slice(0, 3);
}
