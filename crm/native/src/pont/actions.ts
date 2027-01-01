import { coffre, jar } from "./coffre";
import { SITE, va } from "./ecran";
import { Formulaire } from "./formulaire";

const JAR = ["pc_login_email", "pc_spaces", "cleaner_welcome"];
/** Appelle l'action du site par sa porte d'entrée (/api/nettoyeur/app). Une redirection du site devient un changement d'écran. */
export async function appelle(action: string, args: unknown[], /** change l'écran suivant, ou reste ici (null) */ suite: (url: string) => string | null = (u) => u): Promise<any> {
  let j: { result?: any; redirect?: string; error?: string; jar?: Record<string, string | null> } | null = null, ok = false;
  try {
    const r = await fetch(`${SITE}/api/nettoyeur/app`, {
      method: "POST", credentials: "omit", headers: { "content-type": "application/json" },
      body: JSON.stringify({ action, args: args.map((a) => (a instanceof Formulaire ? { __fd: [...a.entries()] } : a)), jar: Object.fromEntries(JAR.map((k) => [k, coffre.getItem(k)])) })
    });
    ok = r.ok; j = await r.json().catch(() => null);
  } catch { return { ok: false, error: "Pas de connexion internet. Réessayez.", __panne: true }; }
  if (!ok || !j) return { ok: false, error: j?.error ?? "Une erreur est survenue. Réessayez dans un instant.", __panne: true };
  for (const [k, v] of Object.entries(j.jar ?? {})) jar.set(k, v);
  if (j.redirect) { const u = suite(j.redirect); if (u) va(u, true); return { ok: false, __redirige: true, vers: j.redirect }; }
  return j.result;
}
/** Ces lectures rendent une liste : sans réseau, une liste vide, comme sur le site. */
const LISTES = new Set(["partnerLiveAction", "ownerLiveAction"]), OU_RIEN = new Set(["partnerInvoicesAction"]);
const lit = async (n: string, a: unknown[]) => { const r = await appelle(n, a); return LISTES.has(n) ? (Array.isArray(r) ? r : []) : OU_RIEN.has(n) ? (Array.isArray(r) ? r : null) : r; };
/** Sert à PCE Gestion (voir actions.gestion.ts). */
export const confirmation = { faite: false };
/** « Se déconnecter » : le jeton de ce téléphone cesse de fonctionner et l'espace est oublié ici. */
export async function deconnecte(token: string) {
  await fetch(`${SITE}/connexion/sortir`, { method: "POST", credentials: "omit", headers: { "content-type": "application/x-www-form-urlencoded" }, body: `t=${encodeURIComponent(token)}` }).catch(() => undefined);
  try {
    const v = JSON.parse(coffre.getItem("pc_spaces") ?? "null") as { email?: string; spaces?: { path: string }[] } | null;
    const rest = (v?.spaces ?? []).filter((s) => !s.path.endsWith(`/${token}`));
    jar.set("pc_spaces", rest.length ? JSON.stringify({ email: v?.email ?? "", spaces: rest }) : null);
  } catch { jar.set("pc_spaces", null); }
  coffre.removeItem("pc_cleaner_link");
  va("/connexion?bye=1", true);
}
module.exports = new Proxy({ appelle, confirmation, deconnecte, __esModule: true } as Record<string, unknown>, {
  get: (t, n) => (typeof n !== "string" ? undefined : n in t ? t[n] : /Action$/.test(n) ? (t[n] = (...a: unknown[]) => lit(n, a)) : undefined)
});
