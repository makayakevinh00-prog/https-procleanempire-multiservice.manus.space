import { describe, expect, it } from "vitest";
import { caseEcheance, filtresFactures, totauxFactures, type FactureListe } from "@/lib/factures-liste";
const f = (x: Partial<FactureListe>): FactureListe => ({ id: "1", number: "F", status: "envoye", billing_month: null, sent_at: null, issue_date: "2026-12-05", due_date: "2027-01-05", total_ht: 100, total_ttc: "120", paid_amount: 0, ...x });
/** Un seul calcul pour le site et PCE Gestion. */
describe("liste des factures", () => {
  const l = [f({}), f({ status: "en_retard", due_date: "2026-12-20", paid_amount: 20 }), f({ status: "brouillon", total_ht: 50 }), f({ status: "paye", paid_amount: 120 }), f({ status: "annule" }), f({ billing_month: "2026-12", due_date: null })];
  it("compte ce qui reste à encaisser, paiements partiels déduits", () => {
    const t = totauxFactures(l, "2026-12"); expect([t.aEncaisser, t.enRetard, t.brouillonsHt, t.factureMois]).toEqual([340, 100, 50, 400]);
  });
  it("range chaque facture ouverte dans une seule échéance, sans rien perdre", () => {
    expect(l.map((i) => caseEcheance(i, "2027-01-01"))).toEqual([1, 0, null, null, null, 3]);
    expect([["2026-12-31", 0], ["2027-01-01", 1], ["2027-01-08", 1], ["2027-01-09", 2], ["2027-01-31", 2], ["2027-02-01", 3]].map(([d]) => caseEcheance(f({ due_date: d as string }), "2027-01-01"))).toEqual([0, 1, 1, 2, 2, 3]);
  });
  it("« à envoyer » : facture automatique émise mais pas encore partie", () => { expect(l.filter(filtresFactures("2026-12").a_envoyer!).length).toBe(1); });
});
