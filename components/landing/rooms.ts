/** Photos de prestations disponibles en relief : chacune a sa carte de profondeur dans /media/depth. */
export type Room = {
  src: string;
  depth: string;
  /** Largeur / hauteur de la photo. */
  aspect: number;
  /** Point regardé, de -1 (gauche) à 1 (droite). */
  focus: number;
  /** Distance parcourue par la caméra dans la pièce. */
  push: number;
};

const room = (name: string, aspect: number, focus = 0, push = 0.34, folder = "landing/"): Room => ({
  src: `/media/photos/${folder}${name}.webp`,
  depth: `/media/depth/${name}.webp`,
  aspect,
  focus,
  push
});

export const ROOMS = {
  entree: room("appart-entree", 1770 / 1176, 0, 0.5),
  cuisine: room("appart-cuisine", 1772 / 1178, 0.25, 0.42),
  salon: room("appart-salon-large", 1774 / 1184, 0.1),
  canape: room("appart-salon-canape", 1772 / 1182),
  tele: room("appart-salon-tv", 1768 / 1180, 0.1),
  repas: room("appart-salle-a-manger", 1768 / 1182),
  chambre: room("appart-chambre-fenetres", 1774 / 1174, 0.1),
  patio: room("appart-chambre-patio", 1766 / 1176),
  terrasse: room("appart-terrasse", 1770 / 1176, 0, 0.5),
  boutique: room("boutique-accueil", 1548 / 1161, 0, 0.35),
  attente: room("boutique-salon-attente", 0.75, 0, 0.3),
  parquet: room("sol-chambre", 0.75, 0, 0.3),
  table: room("table-fleurs", 0.75, 0, 0.25),
  voiture: room("interieur-mercedes-apres", 0.75, 0, 0.2, "")
} satisfies Record<string, Room>;

export type RoomName = keyof typeof ROOMS;

/** Pièce de l'en-tête, choisie d'après l'adresse de la page. La première règle qui correspond l'emporte. */
const rules: [RegExp, RoomName[]][] = [
  [/auto(mobile)?\b/, ["voiture"]],
  [/vitrerie/, ["repas"]],
  [/restaurant/, ["table"]],
  [/airbnb|hotel/, ["chambre", "patio"]],
  [/proprietaire|partenaire/, ["salon"]],
  [/chantier|remise-en-etat/, ["parquet"]],
  [/commerce/, ["attente"]],
  [/bureaux|conciergerie/, ["boutique"]],
  [/contact|devis|faq/, ["canape"]],
  [/nettoyage-|copropriete|zones/, ["entree", "boutique", "tele", "cuisine"]]
];

export function roomFor(pathname: string): RoomName {
  const choices = rules.find(([pattern]) => pattern.test(pathname))?.[1] ?? ["salon"];
  // Même page, même photo : le choix dépend seulement de l'adresse.
  const sum = [...pathname].reduce((total, letter) => total + letter.charCodeAt(0), 0);
  return choices[sum % choices.length];
}
