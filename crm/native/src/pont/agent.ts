
const url = process.env.EXPO_PUBLIC_SUPABASE_URL ?? "", key = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? "";
/** Pas de réseau : l'écran le dit et propose de réessayer, au lieu d'afficher « accès impossible ». */
export class HorsLigne extends Error {}

type Reponse = { data: any; error: { message: string } | null };
/** Même base et mêmes fonctions que le site : le lien personnel du nettoyeur sert de clé à chaque appel. */
async function rpc(fn: string, args: Record<string, unknown>): Promise<Reponse> {
  if (!url || !key) return { data: null, error: { message: "CONFIG: l'application n'est pas reliée au serveur." } };
  let r: Response;
  try { r = await fetch(`${url}/rest/v1/rpc/${fn}`, { method: "POST", headers: { apikey: key, authorization: `Bearer ${key}`, "content-type": "application/json" }, body: JSON.stringify(args) }); }
  catch { throw new HorsLigne("Pas de connexion internet."); }
  const j = await r.json().catch(() => null);
  if (r.status >= 500 && !j?.message) throw new HorsLigne("Service momentanément indisponible.");
  return r.ok ? { data: j, error: null } : { data: null, error: { message: String(j?.message ?? "") } };
}
const client = { rpc };
export const agentClient = () => client;
export function agentMessage(message: string): string {
  const m = /^([A-Z_]{4,}):\s*(.*)$/s.exec(message.trim());
  return m ? m[2]! : "Une erreur est survenue. Réessayez ou prévenez votre responsable.";
}
export const isToken = (t: string) => /^[0-9a-f]{64}$/.test(t);
export const agentPrefs = () => ({ lang: "fr" as const, theme: "light" as const });
