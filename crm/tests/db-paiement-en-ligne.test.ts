import { beforeAll, describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";

const dir = path.join(__dirname, "..", "supabase/migrations");
const read = (p: string) => readFileSync(path.join(__dirname, "..", p), "utf8");
let db: PGlite;
const q = async <T = any>(sql: string, params: any[] = []) => (await db.query<T>(sql, params)).rows;
let n = 0;
async function invoice(o: { reserved?: boolean; paid?: number; status?: string } = {}) {
  n++;
  const [c] = await q("insert into clients(name, is_reserved, reserved_reason) values ($1,$2,$3) returning id", [`Client ${n}`, !!o.reserved, o.reserved ? "essai" : null]);
  const [i] = await q("insert into invoices(client_id, subject) values ($1,'Ménage') returning id", [c.id]);
  await q("insert into invoice_lines(invoice_id, description, quantity, unit_price_ht, vat_rate, position) values ($1,'Ménage',1,100,20,0)", [i.id]);
  await q("select validate_invoice($1, true, true)", [i.id]);
  if (o.paid) await q("update invoices set paid_amount=$2 where id=$1", [i.id, o.paid]);
  if (o.status) await q("select cancel_invoice($1,'essai')", [i.id]);
  return i.id as string;
}
const inv = async (id: string) => (await q("select status, paid_amount::float paid, sepa_status, stripe_payment_intent_id pi from invoices where id=$1", [id]))[0];
const record = async (id: string, pi: string, amount: number) => (await q("select record_online_payment($1,$2,$3) r", [id, pi, amount]))[0].r;
const pays = (pi: string) => q("select match_status, suggested_invoice_id, matched_invoice_id, source from payments where reference=$1", [pi]);

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`create schema auth; create function auth.uid() returns uuid language sql as $$ select null::uuid $$; create function auth.jwt() returns jsonb language sql as $$ select '{"email":"contact@procleanempire.com"}'::jsonb $$; create role authenticated; create role anon; create role service_role;`);
  await db.exec(read("supabase/migrations/0001_schema.sql"));
  await db.exec(read("supabase/seed.sql"));
  for (const f of readdirSync(dir).filter((x) => x.endsWith(".sql") && !x.endsWith("_down.sql")).sort().slice(1)) await db.exec(read(`supabase/migrations/${f}`));
}, 120_000);

describe("paiement en ligne (base)", () => {
  it("est éteint par défaut", async () => {
    expect((await q("select online_payment_enabled e from app_settings"))[0].e).toBe(false);
  });
  it("solde la facture, et une notification répétée ne compte pas deux fois", async () => {
    const id = await invoice();
    expect(await record(id, "pi_a", 120)).toBe("rapproche");
    expect(await record(id, "pi_a", 120)).toBe("deja");
    expect(await inv(id)).toMatchObject({ status: "paye", paid: 120, pi: "pi_a" });
    expect(await pays("pi_a")).toHaveLength(1);
  });
  it("contact réservé : l'argent est enregistré, le patron rattache lui-même", async () => {
    const id = await invoice({ reserved: true });
    expect(await record(id, "pi_b", 120)).toBe("a_verifier");
    expect((await inv(id)).paid).toBe(0);
    expect((await pays("pi_b"))[0]).toMatchObject({ match_status: "propose", suggested_invoice_id: id });
  });
  it("montant supérieur au reste dû (virement arrivé entre-temps) : à vérifier, jamais de trop-perçu silencieux", async () => {
    const id = await invoice({ paid: 50 });
    expect(await record(id, "pi_c", 120)).toBe("a_verifier");
    expect((await inv(id)).paid).toBe(50);
  });
  it("facture annulée entre-temps : le paiement reste visible et non rattaché", async () => {
    const id = await invoice({ status: "annule" });
    expect(await record(id, "pi_d", 120)).toBe("a_verifier");
    expect((await pays("pi_d"))[0]).toMatchObject({ match_status: "non_rapproche", matched_invoice_id: null });
  });
  it("un visiteur ou un compte ordinaire ne peut pas appeler la fonction", async () => {
    for (const r of ["anon", "authenticated"]) expect((await q("select has_function_privilege($1,'record_online_payment(uuid,text,numeric)','execute') h", [r]))[0].h).toBe(false);
  });
  it("le retour arrière puis la remise en place fonctionnent et gardent les paiements", async () => {
    await db.exec(read("supabase/migrations/0119_down.sql"));
    expect(await pays("pi_a")).toHaveLength(1);
    await db.exec(read("supabase/migrations/0119_paiement_en_ligne.sql"));
  });
});
