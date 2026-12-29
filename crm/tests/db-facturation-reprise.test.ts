import { describe, it, expect, beforeAll } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";

const dir = path.join(__dirname, "..", "supabase/migrations");
const read = (p: string) => readFileSync(path.join(__dirname, "..", p), "utf8");
let db: PGlite;
let secret: string;
const q = async <T = any>(sql: string, params: any[] = []) => (await db.query<T>(sql, params)).rows;
const data = async (month: string) => (await q("select automation_month_data($1,$2) d", [secret, month]))[0].d;

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`create schema auth; create function auth.uid() returns uuid language sql as $$ select null::uuid $$; create function auth.jwt() returns jsonb language sql as $$ select '{}'::jsonb $$; create role authenticated; create role anon;`);
  await db.exec(read("supabase/migrations/0001_schema.sql"));
  await db.exec(read("supabase/seed.sql"));
  for (const f of readdirSync(dir).filter((n) => n.endsWith(".sql") && !n.endsWith("_down.sql")).sort().slice(1)) await db.exec(read(`supabase/migrations/${f}`));
  secret = (await q("select automation_secret s from app_settings"))[0].s;
  await q("update app_settings set auto_invoicing_start_month='2026-11'");
});

describe("données de facturation (base)", () => {
  it("charge les passages non facturés depuis le démarrage, pas avant, pas après le mois", async () => {
    const [c] = await q("insert into clients(name) values ('Reprise SA') returning id");
    for (const d of ["2026-10-31", "2026-11-12", "2027-01-05", "2027-02-02"])
      await q("insert into interventions(client_id,title,scheduled_date,status,unit_price_ht) values ($1,'Passage',$2::date,'realise',60)", [c.id, d]);
    const dates = (await data("2027-01")).interventions.map((i: any) => i.scheduled_date).sort();
    expect(dates).toEqual(["2026-11-12", "2027-01-05"]);
  });
  it("signale les factures manuelles du mois et si le mois a déjà des factures", async () => {
    const [c] = await q("insert into clients(name) values ('Manuelle SA') returning id");
    expect((await data("2027-03")).month_has_invoices).toBe(false);
    await q("insert into invoices(client_id, subject, issue_date) values ($1,'à la main','2027-03-06')", [c.id]);
    expect((await data("2027-03")).manual_invoice_clients).toEqual([c.id]);
    await q("insert into invoices(client_id, subject, billing_month, status) values ($1,'auto','2027-03','annule')", [c.id]);
    expect((await data("2027-03")).month_has_invoices).toBe(true);   // une facture annulée ne doit pas être régénérée par le rattrapage
  });
  it("le secret reste exigé et jamais renvoyé", async () => {
    await expect(db.query("select automation_month_data('mauvais','2027-01')")).rejects.toThrow(/ACCES_REFUSE/);
    expect((await data("2027-01")).settings.automation_secret).toBeUndefined();
  });
});
