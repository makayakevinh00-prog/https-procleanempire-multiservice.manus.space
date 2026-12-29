import { monthlyOf } from "@/lib/activity-data";
import { shiftMonth } from "@/lib/objectifs";

/** Une seule définition par indicateur, partagée par les écrans. */
const n = (v: unknown) => (v === null || v === undefined || v === "" ? 0 : Number(v));
const r2 = (v: number) => Math.round(v * 100) / 100;

/** Contrat qui compte aujourd'hui : actif et pas encore arrivé à sa date de fin. */
export const enCours = (c: { status?: string | null; end_date?: string | null }, today: string) =>
  c.status === "actif" && (!c.end_date || c.end_date >= today);

/** Récurrent HT par mois des contrats en cours. « Signé » n'entre pas en compte. */
export function recurrentHt(contracts: any[], today: string) {
  const list = contracts.filter((c) => enCours(c, today));
  const total = r2(list.reduce((a, c) => a + monthlyOf(c), 0));
  return { total, contrats: list.length };
}

/** Premier jour d'une fenêtre de 12 mois, mois en cours compris. */
export const debutDouzeMois = (month: string) => `${shiftMonth(month, -11)}-01`;

/** Dépense hors TVA quand la TVA est saisie ; sinon le montant payé tel quel. */
export const depenseHt = (p: { amount: unknown; vat_amount?: unknown }) => r2(n(p.amount) - n(p.vat_amount));

/** TVA contenue dans ce qui reste à encaisser. */
export const tvaRestante = (invoices: { total_ht: unknown; total_ttc: unknown; paid_amount: unknown }[]) =>
  r2(invoices.reduce((a, i) => {
    const ttc = n(i.total_ttc);
    return ttc > 0 ? a + (ttc - n(i.total_ht)) * ((ttc - n(i.paid_amount)) / ttc) : a;
  }, 0));
