import { createElement } from "react";
/** PCE Gestion : toutes les pages du CRM. Une page absente de cette liste s'ouvrirait sur le site : tests/app-gestion.test.ts le refuse. */
type Charge = () => { default: (p: { params: Record<string, string>; searchParams: Record<string, string> }) => unknown };
const ID = "([0-9a-f]{8}-[0-9a-f-]{27})";
/* eslint-disable @typescript-eslint/no-require-imports */
/** Une page qui garde elle-même ses champs (« use client ») s'affiche comme un composant, pas comme un calcul. */
const enComposant = (m: { default: any }) => ({ default: () => createElement(m.default) });
export const ROUTES: [RegExp, string[], Charge, "crm" | "natif" | "seul"][] = [
  [/^\/login$/, [], () => require("site/app/login/page"), "seul"],
  [/^\/$/, [], () => require("./accueil.gestion"), "natif"],
  [/^\/bienvenue$/, [], () => require("site/app/(app)/bienvenue/page"), "crm"],
  [/^\/actions$/, [], () => require("site/app/(app)/actions/page"), "crm"],
  [/^\/recherche$/, [], () => require("site/app/(app)/recherche/page"), "crm"],
  [/^\/clients$/, [], () => require("site/app/(app)/clients/page"), "crm"],
  [/^\/clients\/new$/, [], () => require("site/app/(app)/clients/new/page"), "crm"],
  [new RegExp(`^/clients/${ID}$`), ["id"], () => require("site/app/(app)/clients/[id]/page"), "crm"],
  [new RegExp(`^/clients/${ID}/edit$`), ["id"], () => require("site/app/(app)/clients/[id]/edit/page"), "crm"],
  [/^\/planning$/, [], () => require("site/app/(app)/planning/page"), "crm"],
  [/^\/missions$/, [], () => require("site/app/(app)/missions/page"), "crm"],
  [/^\/missions\/a-verifier$/, [], () => require("site/app/(app)/missions/a-verifier/page"), "crm"],
  [/^\/missions\/problemes$/, [], () => require("site/app/(app)/missions/problemes/page"), "crm"],
  [new RegExp(`^/missions/${ID}$`), ["id"], () => require("site/app/(app)/missions/[id]/page"), "crm"],
  [/^\/factures$/, [], () => require("site/app/(app)/factures/page"), "crm"],
  [/^\/factures\/new$/, [], () => require("site/app/(app)/factures/new/page"), "crm"],
  [new RegExp(`^/factures/${ID}$`), ["id"], () => require("site/app/(app)/factures/[id]/page"), "crm"],
  [new RegExp(`^/factures/${ID}/edit$`), ["id"], () => require("site/app/(app)/factures/[id]/edit/page"), "crm"],
  [/^\/messages$/, [], () => require("site/app/(app)/messages/page"), "crm"],
  [/^\/acces$/, [], () => require("site/app/(app)/acces/page"), "crm"],
  [/^\/activites$/, [], () => require("site/app/(app)/activites/page"), "crm"],
  [/^\/analyses$/, [], () => require("site/app/(app)/analyses/page"), "crm"],
  [/^\/boite$/, [], () => require("site/app/(app)/boite/page"), "crm"],
  [/^\/calendrier$/, [], () => require("site/app/(app)/calendrier/page"), "crm"],
  [/^\/catalogue$/, [], () => require("site/app/(app)/catalogue/page"), "crm"],
  [/^\/comptabilite$/, [], () => require("site/app/(app)/comptabilite/page"), "crm"],
  [/^\/compte$/, [], () => enComposant(require("site/app/(app)/compte/page")), "crm"],
  [/^\/conciergerie$/, [], () => require("site/app/(app)/conciergerie/page"), "crm"],
  [/^\/conciergerie\/acces$/, [], () => require("site/app/(app)/conciergerie/acces/page"), "crm"],
  [/^\/conciergerie\/releve$/, [], () => require("site/app/(app)/conciergerie/releve/page"), "crm"],
  [/^\/contrats$/, [], () => require("site/app/(app)/contrats/page"), "crm"],
  [/^\/contrats\/new$/, [], () => require("site/app/(app)/contrats/new/page"), "crm"],
  [/^\/croissance$/, [], () => require("site/app/(app)/croissance/page"), "crm"],
  [/^\/croissance\/aides$/, [], () => require("site/app/(app)/croissance/aides/page"), "crm"],
  [/^\/demandes$/, [], () => require("site/app/(app)/demandes/page"), "crm"],
  [/^\/devis$/, [], () => require("site/app/(app)/devis/page"), "crm"],
  [/^\/devis\/ia$/, [], () => require("site/app/(app)/devis/ia/page"), "crm"],
  [/^\/devis\/new$/, [], () => require("site/app/(app)/devis/new/page"), "crm"],
  [/^\/documents$/, [], () => require("site/app/(app)/documents/page"), "crm"],
  [/^\/equipe$/, [], () => require("site/app/(app)/equipe/page"), "crm"],
  [/^\/facturation-auto$/, [], () => require("site/app/(app)/facturation-auto/page"), "crm"],
  [/^\/fournisseurs$/, [], () => require("site/app/(app)/fournisseurs/page"), "crm"],
  [/^\/jarvis$/, [], () => require("site/app/(app)/jarvis/page"), "crm"],
  [/^\/jarvis\/alertes$/, [], () => require("site/app/(app)/jarvis/alertes/page"), "crm"],
  [/^\/journal$/, [], () => require("site/app/(app)/journal/page"), "crm"],
  [/^\/nettoyeurs$/, [], () => require("site/app/(app)/nettoyeurs/page"), "crm"],
  [/^\/nettoyeurs\/messages$/, [], () => require("site/app/(app)/nettoyeurs/messages/page"), "crm"],
  [/^\/paiements$/, [], () => require("site/app/(app)/paiements/page"), "crm"],
  [/^\/parametres$/, [], () => require("site/app/(app)/parametres/page"), "crm"],
  [/^\/processus$/, [], () => require("site/app/(app)/processus/page"), "crm"],
  [/^\/prospection$/, [], () => require("site/app/(app)/prospection/page"), "crm"],
  [/^\/prospection\/carte$/, [], () => require("site/app/(app)/prospection/carte/page"), "crm"],
  [/^\/recrutement$/, [], () => require("site/app/(app)/recrutement/page"), "crm"],
  [/^\/sites$/, [], () => require("site/app/(app)/sites/page"), "crm"],
  [/^\/sites\/new$/, [], () => require("site/app/(app)/sites/new/page"), "crm"],
  [/^\/sur-place$/, [], () => require("site/app/(app)/sur-place/page"), "crm"],
  [/^\/tresorerie$/, [], () => require("site/app/(app)/tresorerie/page"), "crm"],
  [/^\/veille$/, [], () => require("site/app/(app)/veille/page"), "crm"],
  [/^\/veille\/territoire$/, [], () => require("site/app/(app)/veille/territoire/page"), "crm"],
  [/^\/veille\/territoire\/avance$/, [], () => require("site/app/(app)/veille/territoire/avance/page"), "crm"],
  [new RegExp(`^/conciergerie/reference/${ID}$`), ["id"], () => require("site/app/(app)/conciergerie/reference/[id]/page"), "crm"],
  [new RegExp(`^/conciergerie/veille/${ID}$`), ["id"], () => require("site/app/(app)/conciergerie/veille/[id]/page"), "crm"],
  [new RegExp(`^/contrats/${ID}$`), ["id"], () => require("site/app/(app)/contrats/[id]/page"), "crm"],
  [new RegExp(`^/devis/${ID}$`), ["id"], () => require("site/app/(app)/devis/[id]/page"), "crm"],
  [new RegExp(`^/devis/${ID}/edit$`), ["id"], () => require("site/app/(app)/devis/[id]/edit/page"), "crm"],
  [new RegExp(`^/fournisseurs/${ID}$`), ["id"], () => require("site/app/(app)/fournisseurs/[id]/page"), "crm"],
  [/^\/jarvis\/([a-z-]{2,30})$/, ["agent"], () => require("site/app/(app)/jarvis/[agent]/page"), "crm"],
  [new RegExp(`^/missions/${ID}/rapport$`), ["id"], () => require("site/app/(app)/missions/[id]/rapport/page"), "crm"],
  [new RegExp(`^/sites/${ID}$`), ["id"], () => require("site/app/(app)/sites/[id]/page"), "crm"],
  [new RegExp(`^/veille/${ID}$`), ["id"], () => require("site/app/(app)/veille/[id]/page"), "crm"]
];
/** Écrans rapides dessinés pour l'application. Toute autre demande (formulaire, filtre rare, « complet ») affiche la page entière du CRM : rien n'est perdu. */
const RAPIDES: Record<string, [string[], Charge]> = {
  "/clients": [["etape", "filtre"], () => require("./clients.gestion")], "/planning": [["jour", "mois"], () => require("./planning.gestion")], "/factures": [["statut", "famille"], () => require("./factures.gestion")]
};
export function trouve(path: string, query?: Record<string, string>) {
  const r = RAPIDES[path];
  // « mois » seul vient d'un lien de la page entière : il y reste. Après une action (ok, error), on revient à l'écran rapide.
  if (r && query && Object.keys(query).every((k) => k === "ok" || k === "error" || r[0].includes(k)) && !(query.mois && !query.ok && !query.error)) return { params: {}, charge: r[1], genre: "natif" as const };
  for (const [re, noms, charge, genre] of ROUTES) { const m = re.exec(path); if (m) return { params: Object.fromEntries(noms.map((n, i) => [n, m[i + 1]!])), charge, genre }; }
  return null;
}
