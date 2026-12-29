import { describe, it, expect, beforeAll } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";

const dir = path.join(__dirname, "..", "supabase/migrations");
const read = (p: string) => readFileSync(path.join(__dirname, "..", p), "utf8");
let db: PGlite;
let client: string, other: string;
const q = async <T = any>(sql: string, params: any[] = []) => (await db.query<T>(sql, params)).rows;
const run = (sql: string, id: string) => db.query(sql, [id]);

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`create schema auth; create function auth.uid() returns uuid language sql as $$ select null::uuid $$; create function auth.jwt() returns jsonb language sql as $$ select '{}'::jsonb $$; create role authenticated; create role anon;`);
  await db.exec(read("supabase/migrations/0001_schema.sql"));
  await db.exec(read("supabase/seed.sql"));
  for (const f of readdirSync(dir).filter((n) => n.endsWith(".sql") && !n.endsWith("_down.sql")).sort().slice(1)) await db.exec(read(`supabase/migrations/${f}`));
  client = (await q("insert into clients(name) values ('Figé SA') returning id"))[0].id;
  other = (await q("insert into clients(name) values ('Autre SA') returning id"))[0].id;
});

const line = (table: "invoice_lines" | "quote_lines", fk: string, id: string) =>
  q(`insert into ${table}(${fk}, description, unit_price_ht) values ($1,'Passage',60)`, [id]);
async function issued() {
  const id = (await q("insert into invoices(client_id, subject) values ($1,'Ménage') returning id", [client]))[0].id;
  await line("invoice_lines", "invoice_id", id);
  await q("select validate_invoice($1)", [id]);
  return id as string;
}
async function quote(status = "accepte") {
  const id = (await q("insert into quotes(client_id, subject) values ($1,'Devis') returning id", [client]))[0].id;
  await line("quote_lines", "quote_id", id);
  await q("update quotes set status = $2 where id = $1", [id, status]);
  return id as string;
}
const sign = (id: string) => q("insert into signature_requests(token, kind, quote_id, doc_number, signer_email, pdf_b64, doc_hash, expires_at, status) values (repeat(md5($1::text),2),'devis',$1::uuid,'D-1','a@b.fr','x','x',now() + interval '1 day','signe')", [id]);

describe("facture émise", () => {
  it("son contenu ne change plus", async () => {
    const id = await issued();
    for (const set of ["total_ttc = 1", "total_ht = 1", "total_vat = 1", "subject = 'autre'", "notes = 'x'", "issue_date = '2020-01-01'", "number = 'F-1'", "billing_month = '2020-01'", "validated_at = now() - interval '1 day'"])
      await expect(run(`update invoices set ${set} where id = $1`, id), set).rejects.toThrow(/FACTURE_VERROUILLEE/);
    await expect(db.query("update invoices set client_id = $2 where id = $1", [id, other])).rejects.toThrow(/FACTURE_VERROUILLEE/);
  });
  it("ne redevient jamais un brouillon, et une facture annulée ne revit pas", async () => {
    const id = await issued();
    await expect(run("update invoices set status='brouillon', number=null, validated_at=null where id = $1", id)).rejects.toThrow(/FACTURE_VERROUILLEE/);
    await q("select cancel_invoice($1,'erreur')", [id]);
    await expect(run("update invoices set status='envoye' where id = $1", id)).rejects.toThrow(/FACTURE_VERROUILLEE/);
  });
  it("le suivi (envoi, paiement, relance, échéance, activité) reste possible", async () => {
    const id = await issued();
    await run("update invoices set sent_at=now(), sent_to='a@b.fr', service_date=current_date, activity='ponctuel', due_date=current_date - 2 where id = $1", id);
    await run("update invoices set status='en_retard', reminder_count=1, last_reminder_at=now() where id = $1", id);
    await run("update invoices set status='paye', paid_at=now(), paid_amount=total_ttc where id = $1", id);
    await run("update invoices set status='envoye', paid_at=null, paid_amount=0 where id = $1", id);
  });
});

describe("devis accepté", () => {
  it("ses lignes et son contenu ne changent plus", async () => {
    const id = await quote();
    await expect(line("quote_lines", "quote_id", id)).rejects.toThrow(/DEVIS_VERROUILLE/);
    await expect(run("update quote_lines set unit_price_ht = 1 where quote_id = $1", id)).rejects.toThrow(/DEVIS_VERROUILLE/);
    await expect(run("delete from quote_lines where quote_id = $1", id)).rejects.toThrow(/DEVIS_VERROUILLE/);
    for (const set of ["subject='x'", "notes='x'", "total_ttc=1", "issue_date='2020-01-01'"])
      await expect(run(`update quotes set ${set} where id = $1`, id), set).rejects.toThrow(/DEVIS_VERROUILLE/);
  });
  it("la conversion en facture et le classement restent possibles", async () => {
    const id = await quote();
    await run("update quotes set activity='ponctuel' where id = $1", id);
    await q("select convert_quote_to_invoice($1)", [id]);
  });
  it("non signé : on peut le rouvrir pour le corriger", async () => {
    const id = await quote();
    await run("update quotes set status='brouillon' where id = $1", id);
    await run("update quote_lines set unit_price_ht = 70 where quote_id = $1", id);
  });
  it("signé : ni réouverture ni suppression", async () => {
    const id = await quote();
    await sign(id);
    await expect(run("update quotes set status='brouillon' where id = $1", id)).rejects.toThrow(/DEVIS_SIGNE/);
    await expect(run("delete from quotes where id = $1", id)).rejects.toThrow(/DEVIS_SIGNE/);
  });
  it("non signé : la suppression emporte toujours ses lignes", async () => {
    const id = await quote();
    await run("delete from quotes where id = $1", id);
    expect(await q("select 1 from quote_lines where quote_id = $1", [id])).toEqual([]);
  });
  it("supprimer un devis lié à une facture annulée reste possible", async () => {
    const id = await quote();
    const inv = (await q("select convert_quote_to_invoice($1) i", [id]))[0].i;
    await q("select validate_invoice($1)", [inv]);
    await q("select cancel_invoice($1,'erreur')", [inv]);
    await run("delete from quotes where id = $1", id);
  });
});
