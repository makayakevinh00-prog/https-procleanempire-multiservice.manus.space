/**
 * Essai de bout en bout : le client réserve, le nettoyeur prend et fait le ménage, le patron valide, la facture part avec son lien,
 * le client paie en ligne, le nettoyeur est payé. Vraie base, vraies fonctions, vraie automatisation ; seuls Stripe et l'e-mail sont simulés.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import path from "node:path";
import { runDaily, type Deps } from "@/lib/automation/run";
import { addDays, monthOf, parisToday } from "@/lib/domain/dates";
import { readPayToken } from "@/lib/pay-link";

const dir = path.join(__dirname, "..", "supabase/migrations");
const read = (p: string) => readFileSync(path.join(__dirname, "..", p), "utf8");
const PIX = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
const TOKEN = "e".repeat(64), today = parisToday();
let db: PGlite, secret = "", cleaner = "", job = "", clientId = "", invoiceId = "", payUrl = "";
const q = async <T = any>(sql: string, params: any[] = []) => (await db.query<T>(sql, params)).rows;
const one = async (sql: string, params: any[] = []) => (await q(sql, params))[0];
const mails: any[] = [];
const deps = (now = new Date()): Deps => ({
  secret, now, mailConfigured: () => true, sendMail: async (m) => { mails.push(m); return { sent: true }; },
  rpc: async (name, args) => {
    const keys = Object.keys(args);
    const vals = keys.map((k) => { const v = args[k]; return v !== null && typeof v === "object" && (!Array.isArray(v) || v.some((x) => typeof x === "object" && x !== null)) ? JSON.stringify(v) : v; });
    try { return { data: (await one(`select ${name}(${keys.map((k, i) => `${k} => $${i + 1}`).join(", ")}) r`, vals))?.r ?? null, error: null }; }
    catch (e) { return { data: null, error: { message: (e as Error).message } }; }
  }
});

beforeAll(async () => {
  process.env.STRIPE_SECRET_KEY = "sk_test_factice";
  db = new PGlite();
  await db.exec(`create schema auth; create function auth.uid() returns uuid language sql as $$ select null::uuid $$; create function auth.jwt() returns jsonb language sql as $$ select '{"email":"contact@procleanempire.com"}'::jsonb $$; create role authenticated; create role anon; create role service_role;`);
  await db.exec(read("supabase/migrations/0001_schema.sql"));
  await db.exec(read("supabase/seed.sql"));
  for (const f of readdirSync(dir).filter((x) => x.endsWith(".sql") && !x.endsWith("_down.sql")).sort().slice(1)) await db.exec(read(`supabase/migrations/${f}`));
  secret = (await one("select automation_secret s from app_settings")).s;
  await q("update app_settings set online_payment_enabled = true, auto_invoicing_enabled = true, auto_invoicing_start_month = $1, billing_requires_validation = true, auto_planning_enabled = false", [monthOf(today)]);
  await q("update marketplace_settings set auto_accept_bookings = true, auto_payout = true, auto_validate = false, linen_bonus = 0");
  cleaner = (await one("insert into cleaners(full_name, email, siret, departments, status, token_hash, iban, identity_status, certified_at, online) values ('Léa Essai','lea@x.test','12345678900011','{95}','actif',$1,'FR7600000000000000000000001','verifie',now(),true) returning id", [createHash("sha256").update(TOKEN).digest("hex")])).id;
}, 120_000);
afterAll(() => { delete process.env.STRIPE_SECRET_KEY; });

describe("du client à la paie", () => {
  it("1. le client réserve ; la réservation est acceptée et proposée aux nettoyeurs", async () => {
    await q("select book_cleaning_tracked($1)", [JSON.stringify({ name: "Marie Essai", email: "marie@x.test", phone: "0600000000", address: "12 rue de la Paix", postal_code: "95300", city: "Pontoise", job_date: addDays(today, 1), kind: "t2" })]);
    const b = await one("select id from cleaning_bookings");
    const r = (await one("select automation_accept_booking($1,$2,null,null) r", [secret, b.id])).r;
    expect(r.accepted).toBe(true);
    job = r.job_id;
    clientId = (await one("select client_id c from cleaning_jobs where id=$1", [job])).c;
  });
  it("2. le nettoyeur l'accepte, pointe, photographie et termine", async () => {
    await q("select cleaner_accept_job($1,$2)", [TOKEN, job]);
    await q("update cleaning_jobs set job_date=$2 where id=$1", [job, today]); // le jour du ménage est arrivé
    await q("select cleaner_arrive($1,$2)", [TOKEN, job]);
    for (const k of ["avant", "apres"]) {
      const { rooms } = await one("select rooms from cleaning_jobs where id=$1", [job]);
      for (const room of rooms?.length ? rooms : [null]) await q("select cleaner_add_photo($1,$2,$3,'image/png',$4,$5)", [TOKEN, job, k, PIX, room]);
    }
    await q("update cleaning_jobs set checklist = (select coalesce(jsonb_agg(e || '{\"done\":true}'), '[]') from jsonb_array_elements(checklist) e) where id=$1", [job]);
    await q("select cleaner_finish_job($1,$2,null)", [TOKEN, job]);
    expect((await one("select status s from cleaning_jobs where id=$1", [job])).s).toBe("a_verifier");
    expect((await one("select count(*)::int n from interventions where client_id=$1", [clientId])).n).toBe(0); // rien à facturer avant validation
  });
  it("3. le patron valide : le ménage entre dans la facturation du client, une seule fois", async () => {
    for (let i = 0; i < 2; i++) await q("update cleaning_jobs set status='validee', validated_at=now(), validated_by='direction' where id=$1", [job]);
    const rows = await q("select i.stage, i.status, i.unit_price_ht::float p, i.billable, j.id j from interventions i join cleaning_jobs j on j.intervention_id=i.id where i.client_id=$1", [clientId]);
    expect(rows).toEqual([{ stage: "validee", status: "realise", p: 60, billable: true, j: job }]);
    expect((await one("select count(*)::int n from cleaning_jobs where client_id=$1", [clientId])).n).toBe(1); // pas republié
  });
  it("4. la facture est préparée en brouillon, puis validée par le patron et envoyée avec le lien de paiement", async () => {
    const r = await runDaily(deps(), { forceGenerate: true, month: monthOf(today) });
    expect(r.failed).toEqual([]);
    const inv = await one("select id, status, total_ht::float ht, total_ttc::float ttc from invoices where client_id=$1", [clientId]);
    expect(inv).toMatchObject({ status: "brouillon", ht: 60, ttc: 72 });
    invoiceId = inv.id;
    await q("select validate_invoice($1, false, false)", [invoiceId]);
    await q("update clients set auto_send_invoices=true where id=$1", [clientId]);
    mails.length = 0;
    await runDaily(deps(), { forceSend: true });
    const mail = mails.find((m) => [m.to].flat().includes("marie@x.test"));
    payUrl = /https:\/\/\S+\/payer\/\S+/.exec(mail.text)![0];
    expect(readPayToken(payUrl.split("/payer/")[1]!, secret)).toBe(invoiceId);
  });
  it("5. relancer la machine ne refait ni facture ni envoi", async () => {
    mails.length = 0;
    await runDaily(deps(), { forceGenerate: true, month: monthOf(today), forceSend: true });
    expect((await one("select count(*)::int n from invoices where client_id=$1", [clientId])).n).toBe(1);
    expect(mails.filter((m) => [m.to].flat().includes("marie@x.test"))).toHaveLength(0);
  });
  it("6. le client paie en ligne : la facture est soldée", async () => {
    await q("select record_online_payment($1,'pi_essai',72)", [invoiceId]);
    expect(await one("select status, paid_amount::float p from invoices where id=$1", [invoiceId])).toEqual({ status: "paye", p: 72 });
  });
  it("7. le nettoyeur est payé une seule fois, même si la paie est lancée deux fois", async () => {
    const amount = (await one("select cleaner_amount::float a from cleaning_jobs where id=$1", [job])).a;
    expect(amount).toBeGreaterThan(0);
    expect((await one("select automation_create_payouts($1,$2,$3) r", [secret, addDays(today, -6), today])).r).toMatchObject({ payouts: 1, total: amount });
    expect((await one("select owner_create_payouts($1,$2) r", [addDays(today, -6), today])).r.payouts).toBe(0);
    await expect(q("select cleaner_request_payout($1)", [TOKEN])).rejects.toThrow(/aucun ménage/);
    await q("update cleaning_payouts set status='paye', paid_on=$1 where status='a_payer'", [today]);
    expect(await q("select amount::float a, status, jobs from cleaning_payouts where cleaner_id=$1", [cleaner])).toEqual([{ a: amount, status: "paye", jobs: 1 }]);
    console.info(`Essai complet : client 72 € TTC (60 € HT), nettoyeur ${amount} €, reste ${60 - amount} € HT avant frais`);
  });
});

describe("cas particuliers", () => {
  const manual = async (client: string, price = 80) => {
    const id = (await one("insert into cleaning_jobs(client_id,title,job_date,postal_code,city,price_ht,status,cleaner_id) values ($1,'Ménage à la main',$2,'95300','Pontoise',$3,'a_verifier',$4) returning id", [client, today, price, cleaner])).id;
    await q("update cleaning_jobs set status='validee', validated_at=now() where id=$1", [id]);
    return one("select i.stage from cleaning_jobs j left join interventions i on i.id=j.intervention_id where j.id=$1", [id]);
  };
  it("client sous contrat : le ménage attend la décision du patron (peut-être déjà dans le forfait)", async () => {
    const c = (await one("insert into clients(name) values ('Sous contrat') returning id")).id;
    await q("insert into contracts(client_id,label,billing_mode,monthly_amount_ht,status,start_date) values ($1,'Forfait','mensuel',500,'actif',$2)", [c, addDays(today, -40)]);
    expect((await manual(c)).stage).toBe("terminee");
  });
  it("ménage sans prix : rien n'est facturé", async () => {
    const c = (await one("insert into clients(name) values ('Sans prix') returning id")).id;
    expect((await manual(c, 0)).stage).toBeNull();
  });
  it("le retour arrière fonctionne, puis la remise en place", async () => {
    await db.exec(read("supabase/migrations/0120_down.sql"));
    expect((await one("select automation_create_payouts($1,$2,$3) r", [secret, today, today])).r.payouts).toBe(1);
    await db.exec(read("supabase/migrations/0120_chaine_menage_paie.sql"));
  });
});
