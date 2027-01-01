import { beforeAll, describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import path from "node:path";

const read = (p: string) => readFileSync(path.join(__dirname, "..", p), "utf8"), hash = (t: string) => createHash("sha256").update(t).digest("hex");
let db: PGlite;
const q = async <T = any>(sql: string, params: any[] = []) => (await db.query<T>(sql, params)).rows;
const A = "a".repeat(64), B = "b".repeat(64), INVITE = "c".repeat(64), COUPE = "d".repeat(64), N1 = "1".repeat(64), N2 = "2".repeat(64);
let a: string, b: string, invite: string;
async function client(name: string, token: string, extra = "") {
  const id = (await q("insert into clients(name) values ($1) returning id", [name]))[0].id;
  await q("insert into partner_access(client_id, token_hash, sub_status) values ($1,$2,'offert')", [id, hash(token)]);
  if (extra) await q(`update partner_access set ${extra} where client_id = $1`, [id]);
  return id as string;
}
async function facture(c: string, o: { brouillon?: boolean; envoyee?: boolean; payee?: number } = {}) {
  const id = (await q("insert into invoices(client_id, subject) values ($1,'Ménage') returning id", [c]))[0].id;
  await q("insert into invoice_lines(invoice_id, description, quantity, unit_price_ht, vat_rate, position) values ($1,'Ménage',1,100,20,0)", [id]);
  if (!o.brouillon) await q("select validate_invoice($1, true, true)", [id]);
  await q("update invoices set sent_at = $2 where id = $1", [id, o.envoyee ? "2026-12-01" : null]);
  if (o.payee) await q("update invoices set paid_amount = $2 where id = $1", [id, o.payee]);
  return id as string;
}
const lit = async (t: string) => (await q("select partner_invoices($1) r", [t]))[0].r as { online: boolean; invoices: { id: string; remaining: number; status: string }[] };

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`create schema auth; create function auth.uid() returns uuid language sql as $$ select null::uuid $$; create function auth.jwt() returns jsonb language sql as $$ select '{"email":"contact@procleanempire.com"}'::jsonb $$; create role authenticated; create role anon; create role service_role;`);
  for (const f of readdirSync(path.join(__dirname, "../supabase/migrations")).filter((x) => x.endsWith(".sql") && !x.endsWith("_down.sql")).sort()) { await db.exec(read(`supabase/migrations/${f}`)); if (f === "0001_schema.sql") await db.exec(read("supabase/seed.sql")); }
  a = await client("Propriétaire A", A); b = await client("Propriétaire B", B);
  invite = await client("Invité", INVITE); await q("update partner_access set managed_by = $1 where client_id = $2", [a, invite]);
  await client("Coupé", COUPE, "sub_status = 'aucun'");
}, 120_000);

describe("factures dans l'espace du client", () => {
  it("montre ses factures envoyées, avec le reste dû, et jamais un brouillon ni une facture non envoyée", async () => {
    const due = await facture(a, { envoyee: true, payee: 20 });
    await facture(a, { brouillon: true }); await facture(a);
    const annulee = await facture(a, { envoyee: true }); await q("select cancel_invoice($1,'essai')", [annulee]);
    const r = await lit(A);
    expect(r.invoices.map((i) => i.id)).toEqual([due]);
    expect(r.invoices[0]).toMatchObject({ remaining: 100, status: "envoye" });
  });
  it("ne montre jamais celles d'un autre client", async () => {
    const autre = await facture(b, { envoyee: true });
    expect((await lit(A)).invoices.some((i) => i.id === autre)).toBe(false);
    expect((await lit(B)).invoices.map((i) => i.id)).toEqual([autre]);
  });
  it("refuse un lien inconnu, un espace inactif et un propriétaire invité", async () => {
    await expect(lit("e".repeat(64))).rejects.toThrow(/ACCES_REFUSE/);
    await expect(lit(COUPE)).rejects.toThrow(/ABONNEMENT/);
    await expect(lit(INVITE)).rejects.toThrow(/ne concernent pas/);
  });
  it("paiement en ligne : éteint par défaut, et jamais pour un contact réservé", async () => {
    expect((await lit(A)).online).toBe(false);
    await q("update app_settings set online_payment_enabled = true");
    expect((await lit(A)).online).toBe(true);
    await q("update clients set is_reserved = true, reserved_reason = 'essai' where id = $1", [b]);
    expect((await lit(B)).online).toBe(false);
  });
});

describe("étoiles du nettoyeur", () => {
  it("compte ses ménages faits de la semaine et du mois, pas ceux des autres ni les refusés", async () => {
    const mk = async (n: string, t: string, s: string) => (await q("insert into cleaners(full_name, email, siret, departments, status, token_hash) values ($1,$2,$3,'{95}','actif',$4) returning id", [n, `${n}@x.test`, s, hash(t)]))[0].id;
    const n1 = await mk("Un", N1, "12345678900011"), n2 = await mk("Deux", N2, "12345678900012");
    const job = (c: string, s: string, d = "(now() at time zone 'Europe/Paris')::date") => q(`insert into cleaning_jobs(client_id,title,job_date,postal_code,city,price_ht,status,cleaner_id) values ($1,'M',${d},'95300','Pontoise',50,$2,$3)`, [a, s, c]);
    await job(n1, "validee"); await job(n1, "a_verifier"); await job(n1, "acceptee"); await job(n1, "validee", "current_date - 70"); await job(n2, "validee");
    expect((await q("select cleaner_progress($1) r", [N1]))[0].r).toEqual({ week: 2, month: 2 });
    await expect(q("select cleaner_progress($1)", ["9".repeat(64)])).rejects.toThrow(/ACCES_REFUSE/);
  });
  it("le retour arrière retire les deux lectures", async () => {
    await db.exec("begin"); await db.exec(read("supabase/migrations/0122_down.sql"));
    expect((await q("select count(*)::int n from pg_proc where proname in ('partner_invoices','cleaner_progress')"))[0].n).toBe(0);
    await db.exec("rollback");
  });
});
