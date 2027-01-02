import { router } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { createContext, useContext } from "react";
import { Linking } from "react-native";
import { trouve } from "../ecrans/routes";
import { GESTION } from "./theme";

export let SITE = (process.env.EXPO_PUBLIC_SITE_URL ?? "https://proclean-crm.vercel.app").replace(/\/$/, "");
/** PCE Gestion : le site suit la base du compte connecté (gestion/base.ts). */
export const suitLaBase = (site: string) => { SITE = site; };

/** L'écran affiché : son adresse (la même que sur le site) et ce qu'on peut lui demander. */
export type Ecran = { path: string; query: Record<string, string>; refresh: () => void; scrollTo: (y: number) => void; focus: (on: boolean) => void; router: { refresh: () => void; push: (u: string) => void; replace: (u: string) => void; back: () => void } };
export const EcranCtx = createContext<Ecran | null>(null);
export const useEcran = () => useContext(EcranCtx);
let courant: Ecran | null = null;
export const ecranCourant = () => courant;
export const setCourant = (e: Ecran | null) => { courant = e; };

const ONGLETS = /^\/(nettoyeur\/[0-9a-f]{64}(\/(demandes|missions|gains|profil))?|partenaire\/[0-9a-f]{64})$/;
/** PCE Gestion : les premières pages de chaque rubrique se remplacent, comme des onglets. */
const ONGLETS_CRM = /^\/(actions|calendrier|clients|prospection|demandes|devis|contrats|catalogue|planning|missions|conciergerie|activites|sur-place|equipe|nettoyeurs|recrutement|factures|tresorerie|paiements|facturation-auto|comptabilite|fournisseurs|analyses|croissance|veille|processus|documents|messages|bienvenue)?$/;
export const estOnglet = (path: string) => (GESTION ? ONGLETS_CRM : ONGLETS).test(path);
/** Les écrans qui existent dans l'application ; le reste (mentions légales, autres espaces) s'ouvre dans le navigateur intégré. */
const DANS_APP = /^\/(nettoyeur|connexion)(\/|$)|^\/partenaire\/[0-9a-f]{64}(\/|$)/;
/** La clé pour brancher un logiciel se crée sur un ordinateur : elle s'ouvre dans le navigateur intégré. */
const SUR_LE_SITE = /^\/partenaire\/[0-9a-f]{64}\?v=api\b/;

export function decoupe(url: string): { path: string; query: Record<string, string> } {
  const [p = "/", q = ""] = url.split("#")[0]!.split("?");
  const query: Record<string, string> = {};
  for (const kv of q.split("&")) { if (!kv) continue; const i = kv.indexOf("="), k = i < 0 ? kv : kv.slice(0, i), v = i < 0 ? "" : kv.slice(i + 1); try { query[decodeURIComponent(k)] = decodeURIComponent(v.replace(/\+/g, " ")); } catch { query[k] = v; } }
  return { path: p.replace(/\/$/, "") || "/", query };
}

/** Cette adresse du site existe-t-elle comme écran de l'application ? */
export const dansApp = (url: string) => { const { path } = decoupe(url); return !!(GESTION ? trouve(path) : DANS_APP.test(path)) && !SUR_LE_SITE.test(url); };

/** Suit un lien du site : écran natif, page dans le navigateur intégré, ou application du téléphone (Plans, Waze, Mail, Téléphone). */
export function va(url: string, remplace = false) {
  if (url.startsWith("#")) return;
  if (url.startsWith(SITE)) url = url.slice(SITE.length) || "/";
  if (/^(mailto|tel|sms):/.test(url) || /^https:\/\/(waze\.com|maps\.apple\.com|maps\.google\.com|www\.google\.com\/maps)/.test(url)) { void Linking.openURL(url).catch(() => undefined); return; }
  if (/^https?:/.test(url)) { void WebBrowser.openBrowserAsync(url).then(() => courant?.refresh()).catch(() => undefined); return; }
  const { path } = decoupe(url);
  if (GESTION && /^\/api\/(missions|nettoyeurs)\/photo\/|^\/api\/conciergerie\/reference\//.test(path)) return; // la photo s'agrandit sur place (photo.gestion.tsx)
  // Un PDF du CRM demande la connexion : l'application le reçoit elle-même (actions.gestion.ts).
  if (GESTION && path.startsWith("/api/")) { void (require("./actions") as { ouvreDocument: (p: string) => Promise<void> }).ouvreDocument(url.split("#")[0]!); return; } // eslint-disable-line @typescript-eslint/no-require-imports
  if (!dansApp(url)) { void WebBrowser.openBrowserAsync(SITE + url).then(() => courant?.refresh()).catch(() => undefined); return; }
  if (remplace || courant?.path === path || (estOnglet(path) && estOnglet(courant?.path ?? ""))) router.replace(url as any);
  else router.push(url as any);
}
