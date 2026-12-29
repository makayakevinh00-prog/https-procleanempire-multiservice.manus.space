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

const room = (name: string, aspect: number, focus = 0, push = 0.15, folder = "landing/"): Room => ({
  src: `/media/photos/${folder}${name}.webp`,
  depth: `/media/depth/${name}.webp`,
  aspect,
  focus,
  push
});

export const ROOMS = {
  // Mises en scène : une personne au travail ajoutée dans nos vraies photos (image d'illustration).
  menageMachine: room("menage-machine", 1, 0, 0.08),
  menageMiroir: room("menage-miroir", 1, 0, 0.08),
  menageSanitaires: room("menage-miroir-large", 2000 / 1333, 0.1, 0.1),
  menageSalon: room("menage-salon", 1280 / 720, 0, 0.12),
  menageCuisine: room("menage-cuisine", 1080 / 720, 0.3, 0.12),
  menageChambre: room("menage-chambre", 1280 / 720, 0, 0.12),
  entree: room("appart-entree", 1770 / 1176, 0, 0.2),
  cuisine: room("appart-cuisine", 1772 / 1178, 0.1, 0.18),
  salon: room("appart-salon-large", 1774 / 1184, 0.1),
  canape: room("appart-salon-canape", 1772 / 1182),
  tele: room("appart-salon-tv", 1768 / 1180, 0.1),
  repas: room("appart-salle-a-manger", 1768 / 1182),
  chambre: room("appart-chambre-fenetres", 1774 / 1174, 0.1),
  patio: room("appart-chambre-patio", 1766 / 1176),
  terrasse: room("appart-terrasse", 1770 / 1176),
  attente: room("boutique-salon-attente", 0.75),
  parquet: room("sol-chambre", 0.75),
  table: room("table-fleurs", 0.75),
  voiture: room("interieur-mercedes-apres", 0.75, 0, 0.12, "")
} satisfies Record<string, Room>;

export type RoomName = keyof typeof ROOMS;

/** Pièce de l'en-tête, choisie d'après l'adresse de la page. La première règle qui correspond l'emporte. */
const rules: [RegExp, RoomName[]][] = [
  [/auto(mobile)?\b/, ["voiture"]],
  [/vitrerie/, ["menageMiroir"]],
  [/restaurant/, ["table"]],
  [/airbnb|hotel/, ["menageChambre"]],
  [/proprietaire|partenaire/, ["menageCuisine"]],
  [/chantier|remise-en-etat/, ["parquet"]],
  [/commerce/, ["menageMiroir"]],
  [/bureaux|conciergerie/, ["menageMachine"]],
  [/contact|devis|faq/, ["canape"]],
  [/nettoyage-|copropriete|zones/, ["menageMachine", "menageMiroir"]]
];

export function roomFor(pathname: string): RoomName {
  const choices = rules.find(([pattern]) => pattern.test(pathname))?.[1] ?? ["salon"];
  // Même page, même photo : le choix dépend seulement de l'adresse.
  const sum = [...pathname].reduce((total, letter) => total + letter.charCodeAt(0), 0);
  return choices[sum % choices.length];
}

/** Les mises en scène portent la mention « Image d'illustration ». */
export const isStaged = (name: RoomName) => name.startsWith("menage");
