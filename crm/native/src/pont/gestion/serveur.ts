import { appelle } from "../actions";
import { base } from "./base";
/** Mêmes formes que src/lib/serveur.ts, qonto.ts et veille-api.ts (vérifié par tests/app-gestion.test.ts). */
type EtatServeur = { banque: boolean; cleAdmin: boolean; automatisation: boolean; mail: boolean; ia: boolean; origine: string };
type Treasury = { accounts: { name: string; ibanEnd: string; balance: number }[]; total: number; received: number; spent: number };
type RivalSearch = { rivals: unknown[]; total: number; pages: number; error?: string };

/** Ce que seul le serveur sait : demandé à /api/crm/app, qui vérifie les droits. Aucune clé n'arrive ici. */
const lit = async (nom: string, a?: unknown) => { const r = await appelle("serveur", [nom, a ?? null]); if (!r || r.__panne) throw new Error(r?.error ?? "Service momentanément indisponible."); return r; };
let etat: { v: EtatServeur; le: number; site: string } | null = null;
export async function etatServeur(): Promise<EtatServeur> {
  if (etat && etat.site === base().site && Date.now() - etat.le < 300_000) return etat.v;
  const v = (await lit("etat")) as EtatServeur; etat = { v, le: Date.now(), site: base().site }; return v;
}
export const moisAutomatique = (month: string): Promise<{ data: any; error: { message: string } | null }> => lit("mois", month);
export async function fetchTreasury(since: string): Promise<Treasury> { const r = await lit("tresorerie", since); if (r.probleme) throw new Error(r.probleme); return r; }
export const searchRivals = (o: { lieu: string; q?: string; staff?: boolean; page?: number }): Promise<RivalSearch> => lit("concurrents", o);
