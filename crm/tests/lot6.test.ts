import { describe, it, expect, beforeAll } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { debutDouzeMois, depenseHt, recurrentHt, tvaRestante } from "@/lib/indicateurs";
import { chronologie } from "@/lib/client-360";

const contrat = (o: object) => ({ status: "actif", end_date: null, billing_mode: "mensuel", monthly_amount_ht: "100", per_visit_amount_ht: null, visits_per_week: null, ...o });

describe("indicateurs : une seule définition", () => {
  it("le récurrent ignore les contrats terminés, suspendus ou non actifs", () => {
    const rows = [contrat({}), contrat({ end_date: "2027-01-31" }), contrat({ end_date: "2026-11-30" }), contrat({ status: "en_cours" })];
    expect(recurrentHt(rows, "2026-12-29")).toEqual({ total: 200, contrats: 2 });
  });
  it("la gestion à la commission compte dans le récurrent", () => {
    expect(recurrentHt([contrat({ monthly_amount_ht: null, billing_mode: "commission", commission_pct: "20", commission_base_ht: "1000" })], "2026-12-29").total).toBe(200);
  });
  it("12 mois font 12 mois, mois en cours compris", () => {
    expect(debutDouzeMois("2026-12")).toBe("2026-01-01");
    expect(debutDouzeMois("2027-03")).toBe("2026-04-01");
  });
  it("une dépense compte hors TVA quand la TVA est saisie", () => {
    expect(depenseHt({ amount: "120", vat_amount: "20" })).toBe(100);
    expect(depenseHt({ amount: "120", vat_amount: null })).toBe(120);
  });
  it("la TVA des factures à encaisser suit la part non payée", () => {
    expect(tvaRestante([{ total_ht: 100, total_ttc: 120, paid_amount: 60 }, { total_ht: 50, total_ttc: 50, paid_amount: 0 }])).toBe(10);
  });
});

describe("fiche client : une chronologie unique", () => {
  it("mêle échanges, passages, anomalies, documents, du plus récent au plus ancien", () => {
    const t = chronologie({
      interactions: [{ id: "i1", kind: "appel", summary: "Appelé", occurred_at: "2026-12-01T10:00:00Z" }],
      passages: [{ id: "p1", title: "Ménage", scheduled_date: "2026-12-10", stage: "terminee" }],
      anomalies: [{ id: "a1", kind: "reclamation", description: "Vitre oubliée", status: "ouverte", created_at: "2026-12-11T08:00:00Z" }],
      factures: [{ id: "f1", number: "F-1", status: "envoye", issue_date: "2026-12-05" }, { id: "f2", number: null, status: "brouillon", issue_date: null }],
      devis: [{ id: "d1", number: "D-1", status: "accepte", issue_date: "2026-11-02" }],
      signatures: [{ id: "s1", kind: "contrat", doc_number: "C-1", signed_at: "2026-12-12T09:00:00Z" }],
    });
    expect(t.map((e) => e.id)).toEqual(["s1", "a1", "p1", "f1", "i1", "d1"]);
    expect(t.find((e) => e.id === "p1")!.href).toBe("/missions/p1");
  });
});

describe("TVA saisie sur une dépense", () => {
  const dir = path.join(__dirname, "..", "supabase/migrations");
  const read = (f: string) => readFileSync(path.join(dir, f), "utf8");
  let db: PGlite, supplier: string;
  beforeAll(async () => {
    db = new PGlite();
    await db.exec(`create schema auth; create function auth.uid() returns uuid language sql as $$ select null::uuid $$; create function auth.jwt() returns jsonb language sql as $$ select '{}'::jsonb $$; create role authenticated; create role anon;`);
    await db.exec(read("0001_schema.sql"));
    await db.exec(readFileSync(path.join(dir, "..", "seed.sql"), "utf8"));
    for (const f of readdirSync(dir).filter((n) => n.endsWith(".sql") && !n.endsWith("_down.sql")).sort().slice(1)) await db.exec(read(f));
    supplier = (await db.query<{ id: string }>("insert into suppliers(name) values ('Fournisseur test') returning id")).rows[0].id;
  });
  const add = (amount: number, vat: number | null) => db.query("insert into supplier_payments(supplier_id, paid_on, amount, vat_amount) values ($1,'2026-12-01',$2,$3)", [supplier, amount, vat]);
  it("accepte une TVA absente ou plausible, refuse une TVA négative ou supérieure au montant", async () => {
    await add(120, null); await add(120, 20);
    await expect(add(120, -1)).rejects.toThrow();
    await expect(add(120, 121)).rejects.toThrow();
  });
  it("se retire puis se repose sans perdre les dépenses", async () => {
    await db.exec(read("0117_down.sql"));
    await db.exec(read("0117_tva_depenses.sql"));
    expect((await db.query<{ n: number }>("select count(*)::int as n from supplier_payments where amount = 120")).rows[0].n).toBe(2);
  });
});
