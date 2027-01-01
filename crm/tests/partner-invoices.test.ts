import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { InvoicesView } from "@/components/partenaire/factures";
import { MONTH_STARS, stars, WEEK_STARS } from "@/lib/etoiles";
import { totalDue, type ClientInvoice } from "@/lib/partner-invoices";

const f = (o: Partial<ClientInvoice>): ClientInvoice => ({ id: "1", number: "F-1", subject: null, issue_date: "2026-12-01", due_date: "2026-12-15", total_ttc: 120, remaining: 120, status: "envoye", processing: false, pay: null, ...o });
const html = (l: ClientInvoice[] | null) => renderToStaticMarkup(createElement(InvoicesView, { token: "a".repeat(64), invoices: l }));

describe("écran Factures du client", () => {
  it("additionne le reste dû sans compter un paiement déjà en cours", () => {
    expect(totalDue([f({}), f({ remaining: 20.1 }), f({ remaining: 50, processing: true }), f({ status: "paye", remaining: 0 })])).toBe(140.1);
  });
  it("propose « Payer » seulement quand une adresse de paiement existe", () => {
    expect(html([f({})])).not.toContain(">Payer ");
    const x = html([f({ pay: "https://exemple.test/payer/x" })]);
    expect(x).toContain("https://exemple.test/payer/x"); expect(x).toContain("Payer 120");
  });
  it("dit quand la lecture a échoué, au lieu d'annoncer « à jour »", () => {
    expect(html(null)).toContain("pas disponibles"); expect(html(null)).not.toContain("à jour"); expect(html([])).toContain("à jour");
  });
});

describe("étoiles", () => {
  it("avancent palier par palier, sans dépasser", () => {
    expect(stars(0, WEEK_STARS)).toMatchObject({ won: 0, pct: 0 });
    expect(stars(3, WEEK_STARS)).toMatchObject({ won: 1, pct: 0 });
    expect(stars(8, WEEK_STARS)).toMatchObject({ won: 2, pct: 50 });
    expect(stars(99, MONTH_STARS)).toMatchObject({ won: 3, pct: 100 });
  });
});
