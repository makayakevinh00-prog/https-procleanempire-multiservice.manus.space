import { beforeAll, describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import path from "node:path";

const D = path.join(__dirname, "../supabase/migrations"), lis = (f: string) => readFileSync(path.join(D, f), "utf8");
const hash = (t: string) => createHash("sha256").update(t).digest("hex"), P = "a".repeat(64), G = "b".repeat(64), C = "c".repeat(64);
let db: PGlite; const q = async <T = any>(s: string, p: any[] = []) => (await db.query<T>(s, p)).rows;
const membre = (email: string, kind = "entreprise") => JSON.stringify({ kind, name: "Net Essai", email, siret: "12345678900011", siret_verified: true });

/** 0123 : un propriétaire invite son entreprise de ménage ou un indépendant. */
describe("0123 — équipe des propriétaires", () => {
  beforeAll(async () => {
    db = new PGlite();
    await db.exec(`create schema auth; create function auth.uid() returns uuid language sql as $$ select null::uuid $$; create function auth.jwt() returns jsonb language sql as $$ select '{}'::jsonb $$; create role authenticated; create role anon;
      grant usage on schema public to authenticated, anon; alter default privileges in schema public grant all on tables to authenticated, anon; alter default privileges in schema public grant execute on functions to authenticated, anon;`);
    for (const f of readdirSync(D).filter((x) => x.endsWith(".sql") && !x.endsWith("_down.sql")).sort()) await db.exec(lis(f));
    const [c] = await q("insert into clients(name) values ('Conciergerie') returning id"), [p] = await q("insert into clients(name) values ('Propriétaire') returning id"), [g] = await q("insert into clients(name) values ('Propriétaire géré') returning id");
    await q("insert into partner_access(client_id, token_hash, kind, sub_status) values ($1,$2,'conciergerie','actif'), ($3,$4,'proprietaire','essai')", [c.id, hash(C), p.id, hash(P)]);
    await q("insert into partner_access(client_id, token_hash, kind, managed_by) values ($1,$2,'proprietaire',$3)", [g.id, hash(G), c.id]);
  }, 60_000);
  it("un propriétaire invite une entreprise et un indépendant, et ne voit que son équipe", async () => {
    await q("select partner_team_add($1,$2::jsonb)", [P, membre("net@x.test")]); await q("select partner_team_add($1,$2::jsonb)", [P, membre("inde@x.test", "independant")]);
    expect((await q("select partner_team($1) t", [P]))[0].t.members.map((m: any) => m.kind)).toEqual(["entreprise", "independant"]);
    expect((await q("select partner_team($1) t", [C]))[0].t.members).toEqual([]);
  });
  it("une conciergerie le peut toujours ; un propriétaire qu'elle gère, non", async () => {
    await q("select partner_team_add($1,$2::jsonb)", [C, membre("autre@x.test")]);
    await expect(q("select partner_team_add($1,$2::jsonb)", [G, membre("non@x.test")])).rejects.toThrow(/votre conciergerie gère/);
  });
  it("sans abonnement valide, rien ne s'ouvre", async () => {
    await q("update partner_access set sub_status = 'aucun' where token_hash = $1", [hash(P)]);
    await expect(q("select partner_team_add($1,$2::jsonb)", [P, membre("tard@x.test")])).rejects.toThrow(/ABONNEMENT/);
    await q("update partner_access set sub_status = 'essai' where token_hash = $1", [hash(P)]);
  });
  it("0124 : l'essai s'active une seule fois, pour 30 jours, et jamais sur un compte offert ou géré", async () => {
    const go = async (t: string) => (await q("select partner_trial_start($1) r", [t]))[0].r;
    await q("update partner_access set sub_status = 'aucun', trial_ends_at = null where token_hash = $1", [hash(P)]);
    expect((await go(P)).started).toBe(true); expect((await go(P)).started).toBe(false);
    const [a] = await q("select sub_status, round(extract(epoch from trial_ends_at - now()) / 86400)::int j from partner_access where token_hash = $1", [hash(P)]);
    expect(a).toEqual({ sub_status: "essai", j: 30 });
    await q("update partner_access set trial_ends_at = now() - interval '5 days' where token_hash = $1", [hash(P)]);
    await expect(q("select partner_overview($1)", [P])).rejects.toThrow(/ABONNEMENT/); expect((await go(P)).started).toBe(false);
    await q("update partner_access set trial_ends_at = now() + interval '5 days' where token_hash = $1", [hash(P)]);
    expect((await go(C)).started).toBe(false); expect((await go(G)).started).toBe(false);
    await q("update partner_access set sub_status = 'offert', trial_ends_at = null where token_hash = $1", [hash(C)]); expect((await go(C)).started).toBe(false);
    await expect(go("f".repeat(64))).rejects.toThrow(/ACCES_REFUSE/);
  });
  it("le retour arrière rend la règle d'avant et garde les membres", async () => {
    await db.exec(lis("0123_down.sql")); await expect(q("select partner_team_add($1,$2::jsonb)", [P, membre("x@x.test")])).rejects.toThrow(/réservé aux conciergeries/);
    expect((await q("select count(*)::int n from concierge_team"))[0].n).toBe(3);
  });
});
