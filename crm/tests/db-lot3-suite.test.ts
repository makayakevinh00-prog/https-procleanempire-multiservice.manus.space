import { describe, it, expect, beforeAll } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";

const dir = path.join(__dirname, "..", "supabase/migrations");
const read = (p: string) => readFileSync(path.join(__dirname, "..", p), "utf8");
let db: PGlite;
let client: string;
const q = async <T = any>(sql: string, params: any[] = []) => (await db.query<T>(sql, params)).rows;

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`create schema auth; create function auth.uid() returns uuid language sql as $$ select null::uuid $$; create function auth.jwt() returns jsonb language sql as $$ select '{}'::jsonb $$; create role authenticated; create role anon;`);
  await db.exec(read("supabase/migrations/0001_schema.sql"));
  await db.exec(read("supabase/seed.sql"));
  for (const f of readdirSync(dir).filter((n) => n.endsWith(".sql") && !n.endsWith("_down.sql")).sort().slice(1)) await db.exec(read(`supabase/migrations/${f}`));
  client = (await q("insert into clients(name) values ('Suite SA') returning id"))[0].id;
});

describe("annuler une facture libère ses passages", () => {
  it("les passages redeviennent facturables et gardent la trace de la facture annulée", async () => {
    const inv = (await q("insert into invoices(client_id, subject) values ($1,'Ménage') returning id", [client]))[0].id;
    await q("insert into invoice_lines(invoice_id, description, unit_price_ht) values ($1,'Passage',60)", [inv]);
    const iv = (await q("insert into interventions(client_id, title, scheduled_date, status, unit_price_ht) values ($1,'Passage','2026-12-03','realise',60) returning id", [client]))[0].id;
    await q("update interventions set invoice_id = $2 where id = $1", [iv, inv]);
    await q("select validate_invoice($1)", [inv]);
    await q("select cancel_invoice($1,'erreur de montant')", [inv]);
    const [row] = await q("select invoice_id, released_invoice_id, stage, status from interventions where id = $1", [iv]);
    expect(row).toEqual({ invoice_id: null, released_invoice_id: inv, stage: "facturable", status: "realise" });
  });
});

describe("modifier un devis en une seule opération", () => {
  const make = async () => {
    const id = (await q("insert into quotes(client_id, subject) values ($1,'Avant') returning id", [client]))[0].id;
    await q("insert into quote_lines(quote_id, description, unit_price_ht) values ($1,'Ancienne',50)", [id]);
    return id as string;
  };
  const update = (id: string, lines: unknown) => q("select update_quote($1,'Après','note','2027-01-31',$2::jsonb)", [id, JSON.stringify(lines)]);
  const state = async (id: string) => ({
    subject: (await q("select subject from quotes where id=$1", [id]))[0].subject,
    lines: (await q("select description from quote_lines where quote_id=$1 order by position", [id])).map((r) => r.description)
  });

  it("remplace l'objet et les lignes", async () => {
    const id = await make();
    await update(id, [{ description: "A", quantity: 2, unit_price_ht: 10, vat_rate: 20 }, { description: "B", quantity: 1, unit_price_ht: 5, vat_rate: 20 }]);
    expect(await state(id)).toEqual({ subject: "Après", lines: ["A", "B"] });
  });
  it("si une ligne est refusée, rien ne change", async () => {
    const id = await make();
    await expect(update(id, [{ description: "A", quantity: 1, unit_price_ht: 10, vat_rate: 20 }, { description: null, quantity: 1, unit_price_ht: 10, vat_rate: 20 }])).rejects.toThrow();
    expect(await state(id)).toEqual({ subject: "Avant", lines: ["Ancienne"] });
  });
  it("refuse de vider un devis et signale un devis introuvable", async () => {
    const id = await make();
    await expect(update(id, [])).rejects.toThrow(/DEVIS_SANS_LIGNE/);
    await expect(update("00000000-0000-0000-0000-000000000000", [{ description: "A", quantity: 1, unit_price_ht: 1, vat_rate: 20 }])).rejects.toThrow(/DEVIS_INTROUVABLE/);
  });
});

describe("preuve de signature d'un contrat", () => {
  const make = async (status: string) => {
    const c = (await q("insert into clients(name) values ($1) returning id", [`Signe ${status}`]))[0].id;
    const k = (await q("insert into contracts(client_id, label) values ($1,'Entretien') returning id", [c]))[0].id;
    await q("insert into signature_requests(token, kind, contract_id, client_id, doc_number, signer_email, pdf_b64, doc_hash, expires_at, status) values (repeat(md5($1::text),2),'contrat',$1::uuid,$2,'C-1','a@b.fr','x','x',now() + interval '1 day',$3)", [k, c, status]);
    return { c, k };
  };
  it("un contrat signé ne se supprime pas, même en supprimant le client", async () => {
    const { c, k } = await make("signe");
    await expect(q("delete from contracts where id=$1", [k])).rejects.toThrow(/CONTRAT_SIGNE/);
    await expect(q("delete from clients where id=$1", [c])).rejects.toThrow(/CONTRAT_SIGNE/);
  });
  it("un contrat non signé se supprime toujours", async () => {
    const { k } = await make("en_attente");
    await q("delete from contracts where id=$1", [k]);
    expect(await q("select 1 from contracts where id=$1", [k])).toHaveLength(0);
  });
});
