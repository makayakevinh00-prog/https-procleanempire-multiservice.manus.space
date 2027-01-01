import { agentClient } from "../../pont/agent";

/** Ce que les écrans natifs de l'espace client lisent : les mêmes fonctions de la base que la page du site. */
export type Logement = { id: string; name: string; platform: string; has_ical: boolean; last_sync_at: string | null; last_sync_error: string | null; price: number | null; checkout_time: string; address: string | null; postal_code: string | null; city: string | null; access_notes: string | null; linen_clean: number; linen_dirty: number; linen_per_stay: number; has_guide: boolean; rooms: string[] | null; ref_photos: number; next_checkout: string | null; stays: number };
export type Menage = { id: string; title: string; date: string; status: string; city: string | null; price: number | null; window_start: string; window_end: string; cleaner: string | null; arrived: boolean; tasks_done: number; tasks: number; photos: number; redo: boolean; summary: string | null; ai_status: string | null };
export type Membre = { id: string; kind: "independant" | "entreprise"; name: string; email: string; phone: string | null; siret_verified: boolean; status: string; identity: string; trained: boolean; online: boolean; jobs_done: number; docs: { id: string; expired: boolean; soon: boolean }[] };
export type Equipe = { settings: { require_identity: boolean; require_training: boolean }; listings: { id: string; name: string; own_team: boolean }[]; members: Membre[] };
export type Plan = { stays: { l: string; in: string; out: string }[]; alerts: { unassigned: { id: string; listing: string; date: string; start: string }[]; redo: { id: string; listing: string; date: string }[]; tight: { listing: string; date: string }[] }; kpi: { done_month: number; redo_month: number; cost_month: number; occupancy_pct: number | null } };
export type Profil = { kind: "conciergerie" | "proprietaire"; managed?: boolean; name: string; display_name: string; primary: string; accent: string; logo: string | null };
export type Direct = { job: string; title: string; status: string; cleaner: string | null; arrived_at: string | null; moving: boolean; eta_minutes: number | null };
export type Espace = { token: string; today: string; profil: Profil; logements: Logement[]; menages: Menage[]; direct: Direct[]; plan: Plan | null; equipe: Equipe | null };
export type Vue = "tableau" | "menages" | "logements" | "equipe" | "marque";

/**
 * Rien (null) = l'écran natif ne convient pas : espace pas encore activé, géré par une conciergerie, ou ancienne base. La page du site s'affiche alors, avec ses propres messages.
 * Une lecture secondaire qui échoue ne cache pas l'écran ; HorsLigne remonte jusqu'à la page, qui le dit.
 */
export async function lit(token: string, vue: Vue): Promise<Espace | null> {
  const c = agentClient(), lis = (f: string, p: object = {}) => c.rpc(f, { p_secret: token, ...p });
  const [o, p, d, plan, equipe] = await Promise.all([lis("partner_overview"), lis("partner_profile"), vue === "tableau" || vue === "menages" ? lis("partner_live") : null, vue === "tableau" ? lis("partner_planning", { p_days: 30 }) : null, vue === "tableau" || vue === "equipe" ? lis("partner_team") : null]);
  if (o.error || p.error || !p.data || p.data.managed) return null;
  if (vue === "equipe" && !equipe?.data) return null;
  if (vue === "marque" && p.data.kind !== "conciergerie") return null;
  return { token, today: o.data.today, profil: p.data, logements: o.data.listings, menages: o.data.jobs, direct: d?.data ?? [], plan: plan?.data ?? null, equipe: equipe?.data ?? null };
}
