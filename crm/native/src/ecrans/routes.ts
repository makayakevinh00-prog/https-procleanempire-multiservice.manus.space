
/** Les pages du site, dans le même ordre d'adresses. Elles sont chargées telles quelles depuis ../src. */
type Charge = () => { default: (p: { params: Record<string, string>; searchParams: Record<string, string> }) => unknown };
const T = "([0-9a-f]{64})";
/* eslint-disable @typescript-eslint/no-require-imports */
export const ROUTES: [RegExp, string[], Charge, "compte" | "client" | "seul"][] = [
  [/^\/nettoyeur$/, [], () => require("site/app/nettoyeur/page"), "seul"],
  [/^\/nettoyeur\/inscription$/, [], () => require("site/app/nettoyeur/inscription/page"), "seul"],
  [new RegExp(`^/nettoyeur/attente/${T}$`), ["token"], () => require("site/app/nettoyeur/attente/[token]/page"), "seul"],
  [/^\/connexion$/, [], () => require("site/app/connexion/page"), "seul"],
  [new RegExp(`^/nettoyeur/${T}$`), ["token"], () => require("site/app/nettoyeur/[token]/page"), "compte"],
  [new RegExp(`^/nettoyeur/${T}/demandes$`), ["token"], () => require("site/app/nettoyeur/[token]/demandes/page"), "compte"],
  [new RegExp(`^/nettoyeur/${T}/missions$`), ["token"], () => require("site/app/nettoyeur/[token]/missions/page"), "compte"],
  [new RegExp(`^/nettoyeur/${T}/gains$`), ["token"], () => require("site/app/nettoyeur/[token]/gains/page"), "compte"],
  [new RegExp(`^/nettoyeur/${T}/profil$`), ["token"], () => require("site/app/nettoyeur/[token]/profil/page"), "compte"],
  [new RegExp(`^/nettoyeur/${T}/profil/adresse$`), ["token"], () => require("site/app/nettoyeur/[token]/profil/adresse/page"), "compte"],
  [new RegExp(`^/nettoyeur/${T}/profil/aide$`), ["token"], () => require("site/app/nettoyeur/[token]/profil/aide/page"), "compte"],
  [new RegExp(`^/nettoyeur/${T}/profil/fiabilite$`), ["token"], () => require("site/app/nettoyeur/[token]/profil/fiabilite/page"), "compte"],
  [new RegExp(`^/nettoyeur/${T}/profil/iban$`), ["token"], () => require("site/app/nettoyeur/[token]/profil/iban/page"), "compte"],
  [new RegExp(`^/nettoyeur/${T}/profil/informations$`), ["token"], () => require("site/app/nettoyeur/[token]/profil/informations/page"), "compte"],
  [new RegExp(`^/nettoyeur/${T}/profil/linge$`), ["token"], () => require("site/app/nettoyeur/[token]/profil/linge/page"), "compte"],
  [new RegExp(`^/nettoyeur/${T}/profil/telephone$`), ["token"], () => require("site/app/nettoyeur/[token]/profil/telephone/page"), "compte"],
  [new RegExp(`^/nettoyeur/${T}/menage/([0-9a-f-]{36})$`), ["token", "job"], () => require("site/app/nettoyeur/[token]/menage/[job]/page"), "compte"],
  [new RegExp(`^/nettoyeur/${T}/certificat$`), ["token"], () => require("site/app/nettoyeur/[token]/certificat/page"), "compte"],
  [new RegExp(`^/nettoyeur/${T}/identite$`), ["token"], () => require("site/app/nettoyeur/[token]/identite/page"), "compte"],
  [new RegExp(`^/nettoyeur/${T}/formation$`), ["token"], () => require("site/app/nettoyeur/[token]/formation/page"), "compte"],
  [new RegExp(`^/nettoyeur/${T}/formation/([a-z]+)$`), ["token", "module"], () => require("site/app/nettoyeur/[token]/formation/[module]/page"), "compte"],
  [new RegExp(`^/nettoyeur/${T}/formation/([a-z]+)/examen$`), ["token", "module"], () => require("site/app/nettoyeur/[token]/formation/[module]/examen/page"), "compte"],
  [new RegExp(`^/nettoyeur/${T}/factures/([^/]+)$`), ["token", "id"], () => require("site/app/nettoyeur/[token]/factures/[id]/page"), "compte"],
  [new RegExp(`^/partenaire/${T}$`), ["token"], () => require("site/app/partenaire/[token]/page"), "client"],
  [new RegExp(`^/partenaire/${T}/menage/([0-9a-f-]{36})$`), ["token", "job"], () => require("site/app/partenaire/[token]/menage/[job]/page"), "client"]
];
/** Écrans natifs de l'espace client. « complet=1 », ou une rubrique qui n'y est pas, affiche la page du site ; l'écran natif peut aussi lui rendre la main (null). */
const NATIFS = new Set(["tableau", "menages", "logements", "equipe", "marque"]);
const CLIENT = new RegExp(`^/partenaire/${T}$`);
export function trouve(path: string, query?: Record<string, string>): { params: Record<string, string>; charge: Charge; genre: string; secours?: Charge } | null {
  const m = query && !query.complet && NATIFS.has(query.v ?? "tableau") ? CLIENT.exec(path) : null;
  if (m) return { params: { token: m[1]! } as Record<string, string>, charge: (() => require("./client")) as Charge, genre: "natif" as const, secours: () => trouve(path)!.charge() };
  for (const [re, noms, charge, genre] of ROUTES) { const m = re.exec(path); if (m) return { params: Object.fromEntries(noms.map((n, i) => [n, m[i + 1]!])), charge, genre, secours: undefined }; }
  return null;
}
