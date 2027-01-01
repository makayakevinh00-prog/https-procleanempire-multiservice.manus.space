import { createClient as cree, type SupabaseClient } from "@supabase/supabase-js";
import { AppState, Platform } from "react-native";
import { coffre } from "../coffre";

/**
 * Le CRM lit la base avec le compte de la personne connectée : la base applique les mêmes droits que sur le site, ligne par ligne.
 * La connexion est gardée dans le trousseau de l'iPhone, en morceaux (une valeur du trousseau est limitée à 2 Ko).
 */
const MORCEAU = 1800;
const memoire = {
  getItem(k: string): string | null {
    const n = Number(coffre.getItem(`${k}.n`) ?? 0); if (!n) return null;
    let v = ""; for (let i = 0; i < n; i++) { const x = coffre.getItem(`${k}.${i}`); if (x == null) return null; v += x; }
    return v;
  },
  setItem(k: string, v: string) {
    const n = Math.ceil(v.length / MORCEAU), avant = Number(coffre.getItem(`${k}.n`) ?? 0);
    for (let i = 0; i < n; i++) coffre.setItem(`${k}.${i}`, v.slice(i * MORCEAU, (i + 1) * MORCEAU));
    coffre.setItem(`${k}.n`, String(n));
    for (let i = n; i < avant; i++) coffre.removeItem(`${k}.${i}`);
  },
  removeItem(k: string) { const n = Number(coffre.getItem(`${k}.n`) ?? 0); coffre.removeItem(`${k}.n`); for (let i = 0; i < n; i++) coffre.removeItem(`${k}.${i}`); }
};

/** Lectures qui n'ont pas abouti (réseau coupé, serveur en panne) : l'écran le dit au lieu d'afficher des zéros. */
export const pannes = { n: 0 };
const appel: typeof fetch = async (u, o) => {
  try { const r = await fetch(u, o); if (r.status >= 500) pannes.n++; return r; } catch (e) { pannes.n++; throw e; }
};

let client: SupabaseClient | null = null;
export function createClient(): SupabaseClient {
  if (client) return client;
  client = cree(process.env.EXPO_PUBLIC_SUPABASE_URL!, process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { storage: memoire, storageKey: "pce_gestion", persistSession: true, autoRefreshToken: true, detectSessionInUrl: false }, global: { fetch: appel }
  });
  // La connexion ne se renouvelle que lorsque l'application est à l'écran.
  if (Platform.OS !== "web") AppState.addEventListener("change", (e) => { if (e === "active") void client!.auth.startAutoRefresh(); else void client!.auth.stopAutoRefresh(); });
  return client;
}
/** La clé du serveur n'existe pas dans l'application. */
export function createAdmin(): never { throw new Error("Réservé au serveur."); }

/** Jeton de la personne connectée, avec au moins trois minutes devant lui ; rien si elle doit se reconnecter. */
export async function jeton(): Promise<string | null> {
  const sb = createClient(), { data } = await sb.auth.getSession();
  if (!data.session) return null;
  if ((data.session.expires_at ?? 0) * 1000 - Date.now() > 180_000) return data.session.access_token;
  const r = await sb.auth.refreshSession();
  return r.data.session?.access_token ?? null;
}
