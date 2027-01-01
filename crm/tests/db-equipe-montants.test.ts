import { beforeAll, describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import path from "node:path";

const D = path.join(__dirname, "../supabase/migrations"), lis = (f: string) => readFileSync(path.join(D, f), "utf8");
const P = "a".repeat(64), hash = (t: string) => createHash("sha256").update(t).digest("hex");
let db: PGlite, client: string, logement: string, reseau: string, membre: string;
const q = async <T = any>(s: string, p: any[] = []) => (await db.query<T>(s, p)).rows;
const menage = async (statut: string, qui: string | null) => (await q(`insert into cleaning_jobs(client_id, listing_id, title, job_date, window_start, window_end, price_ht, status, cleaner_id, postal_code) values ($1,$2,'Ménage', current_date + 1, '11:00', '15:00', 65, $3, $4, '95000') returning id, price_ht, cleaner_amount`, [client, logement, statut, qui]))[0];
const lit = async (id: string) => (await q("select price_ht::float p, cleaner_amount::float n, intervention_id from cleaning_jobs where id = $1", [id]))[0];
const bascule = (on: boolean) => q("select partner_team_listing($1,$2,$3)", [P, logement, on]);

/** 0125 : changer l'équipe d'un logement ne touche jamais à l'argent d'un ménage déjà pris par le réseau. */
describe("0125 — montants et équipe propre", () => {
  beforeAll(async () => {
    db = new PGlite();
    await db.exec(`create schema auth; create function auth.uid() returns uuid language sql as $$ select null::uuid $$; create function auth.jwt() returns jsonb language sql as $$ select '{}'::jsonb $$; create role authenticated; create role anon;
      grant usage on schema public to authenticated, anon; alter default privileges in schema public grant all on tables to authenticated, anon; alter default privileges in schema public grant execute on functions to authenticated, anon;`);
    for (const f of readdirSync(D).filter((x) => x.endsWith(".sql") && !x.endsWith("_down.sql")).sort()) await db.exec(lis(f));
    client = (await q("insert into clients(name) values ('Propriétaire') returning id"))[0].id;
    await q("insert into partner_access(client_id, token_hash, kind, sub_status) values ($1,$2,'proprietaire','actif')", [client, hash(P)]);
    logement = (await q("insert into concierge_listings(name, client_id, cleaning_price_ht, platform) values ('Studio', $1, 65, 'airbnb') returning id", [client]))[0].id;
    reseau = (await q("insert into cleaners(full_name, email, siret, departments, status) values ('Réseau','r@x.test','12345678900011','{95}','actif') returning id"))[0].id;
    await q("select partner_team_add($1,$2::jsonb)", [P, JSON.stringify({ kind: "entreprise", name: "Net Essai", email: "net@x.test", siret: "12345678900012" })]);
    membre = (await q("select cleaner_id from concierge_team"))[0].cleaner_id;
  }, 60_000);

  it("un ménage accepté ou fait par le réseau garde sa paie et sa facture", async () => {
    const pris = await menage("acceptee", reseau), fait = await menage("a_verifier", reseau), avant = Number(pris.cleaner_amount); expect(avant).toBeGreaterThan(0);
    await bascule(true);
    await q("update cleaning_jobs set status = 'validee', validated_at = now() where id = any($1)", [[pris.id, fait.id]]);
    for (const m of [pris, fait]) { const r = await lit(m.id); expect([r.p, r.n]).toEqual([65, avant]); expect(r.intervention_id).not.toBeNull(); }
  });
  it("un ménage libre pris par l'équipe passe à 0 : ni facturé, ni payé par ProClean", async () => {
    const m = await menage("ouverte", null); expect((await lit(m.id)).p).toBe(0);
    await q("update cleaning_jobs set status = 'acceptee', cleaner_id = $2 where id = $1", [m.id, membre]); await q("update cleaning_jobs set status = 'validee', validated_at = now() where id = $1", [m.id]);
    expect(await lit(m.id)).toEqual({ p: 0, n: 0, intervention_id: null });
  });
  it("de retour au réseau, les ménages encore libres retrouvent leur tarif ; ceux de l'équipe restent à 0", async () => {
    const libre = await menage("ouverte", null), equipe = await menage("acceptee", membre); await bascule(false);
    const r = await lit(libre.id); expect(r.p).toBe(65); expect(r.n).toBeGreaterThan(0); expect((await lit(equipe.id)).p).toBe(0);
  });
  it("le paiement ne compte que les ménages du réseau", async () => {
    const r = (await q("select _create_payouts(current_date - 30, current_date) r"))[0].r; expect(r.payouts).toBe(1);
    expect((await q("select cleaner_id from cleaning_payouts")).map((x) => x.cleaner_id)).toEqual([reseau]);
  });
  it("retour arrière complet, puis nouvelle application, sans erreur ni donnée perdue", async () => {
    const n = (await q("select count(*)::int n from cleaning_jobs"))[0].n; await db.exec(lis("0125_down.sql")); await db.exec(lis("0125_equipe_montants.sql")); expect((await q("select count(*)::int n from cleaning_jobs"))[0].n).toBe(n);
  });
});
