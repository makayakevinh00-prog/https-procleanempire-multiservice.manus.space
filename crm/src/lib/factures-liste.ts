/**
 * Liste des factures : les filtres et les totaux, calculés une seule fois pour le site et pour PCE Gestion.
 * Aucune écriture ici.
 */
export type FactureListe = {
  id: string; number: string | null; status: string; billing_month: string | null; sent_at: string | null; issue_date: string | null; due_date: string | null;
  total_ht: number | string; total_ttc: number | string; paid_amount: number | string | null;
};
const n = (v: unknown) => (v === null || v === undefined ? 0 : Number(v));
export const estOuverte = (i: FactureListe) => i.status === "envoye" || i.status === "en_retard";
export const resteDu = (i: FactureListe) => n(i.total_ttc) - n(i.paid_amount);

export const filtresFactures = (mois: string = new Date().toISOString().slice(0, 7)): Record<string, (i: FactureListe) => boolean> => ({
  a_valider: (i) => i.status === "brouillon",
  a_envoyer: (i) => !!i.billing_month && !i.sent_at && estOuverte(i),
  envoye: (i) => i.status === "envoye", en_retard: (i) => i.status === "en_retard", paye: (i) => i.status === "paye", annule: (i) => i.status === "annule",
  ce_mois: (i) => i.status !== "brouillon" && i.status !== "annule" && !!i.issue_date?.startsWith(mois)
});
export function totauxFactures<T extends FactureListe>(l: T[], mois?: string) {
  const f = filtresFactures(mois), ouvertes = l.filter(estOuverte), retard = l.filter(f.en_retard!), brouillons = l.filter(f.a_valider!);
  return {
    ouvertes, retard, brouillons, aEncaisser: ouvertes.reduce((a, i) => a + resteDu(i), 0), enRetard: retard.reduce((a, i) => a + resteDu(i), 0),
    brouillonsHt: brouillons.reduce((a, i) => a + n(i.total_ht), 0), factureMois: l.filter(f.ce_mois!).reduce((a, i) => a + n(i.total_ht), 0)
  };
}
/** Quand l'argent doit rentrer : chaque facture ouverte tombe dans une seule case, et la somme des cases vaut le total à encaisser. */
export const ECHEANCES = ["En retard", "7 jours", "30 jours", "Plus tard"] as const;
export function caseEcheance(i: FactureListe, jour: string): number | null {
  if (!estOuverte(i)) return null;
  if (!i.due_date) return 3;
  const j = Math.round((Date.parse(i.due_date.slice(0, 10)) - Date.parse(jour)) / 86_400_000);
  return j < 0 ? 0 : j <= 7 ? 1 : j <= 30 ? 2 : 3;
}
