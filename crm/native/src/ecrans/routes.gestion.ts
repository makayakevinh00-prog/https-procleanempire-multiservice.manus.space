/** PCE Gestion : les pages du CRM déjà présentes dans l'application. Les autres s'ouvrent sur le site. */
type Charge = () => { default: (p: { params: Record<string, string>; searchParams: Record<string, string> }) => unknown };
const ID = "([0-9a-f]{8}-[0-9a-f-]{27})";
/* eslint-disable @typescript-eslint/no-require-imports */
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
  [/^\/messages$/, [], () => require("site/app/(app)/messages/page"), "crm"]
];
export function trouve(path: string) {
  for (const [re, noms, charge, genre] of ROUTES) { const m = re.exec(path); if (m) return { params: Object.fromEntries(noms.map((n, i) => [n, m[i + 1]!])), charge, genre }; }
  return null;
}
