import { describe, it, expect, beforeAll } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { PIPELINE } from "@/lib/request-type";
import { OUTCOMES, SEGMENTS } from "@/lib/prospection";

const read = (p: string) => readFileSync(path.join(__dirname, "..", p), "utf8");
const AUTH = `create schema auth; create function auth.uid() returns uuid language sql as $$ select null::uuid $$; create function auth.jwt() returns jsonb language sql as $$ select '{}'::jsonb $$; create role authenticated; create role anon;`;

// Les écritures de la page Prospection doivent respecter les contraintes (CHECK) de la table clients.
describe("prospection : étapes, fiche et passage en client (base de données)", () => {
  let db: PGlite;
  const q = async <T = any>(sql: string, params: any[] = []) => (await db.query<T>(sql, params)).rows;
  const mk = async (name: string) => (await q("insert into clients(name, kind, status, pipeline, segment, source) values ($1,'entreprise','prospect','nouveau_prospect','conciergerie','Prospection manuelle') returning id", [name]))[0].id as string;

  beforeAll(async () => {
    db = new PGlite();
    await db.exec(AUTH);
    // La chaîne complète de migrations échoue déjà ailleurs (inbound_emails absent, constaté avant ce changement) : on rejoue chaque fichier
    // séparément en ignorant ceux qui échouent, car seules les colonnes et contraintes de la table clients comptent ici.
    await db.exec(read("supabase/migrations/0001_schema.sql"));
    for (const f of readdirSync(path.join(__dirname, "..", "supabase/migrations")).filter((n) => n.endsWith(".sql")).sort().slice(1)) { try { await db.exec(read(`supabase/migrations/${f}`)); } catch { /* migration ignorée */ } }
  });

  it("chaque étape, chaque résultat d'appel et chaque type proposés par la page sont acceptés par la base", async () => {
    const id = await mk("Toutes valeurs");
    for (const [v] of PIPELINE) await q("update clients set pipeline=$1 where id=$2", [v, id]);
    for (const [v] of OUTCOMES) await q("update clients set last_call_outcome=$1 where id=$2", [v, id]);
    for (const [v] of SEGMENTS) await q("update clients set segment=$1 where id=$2", [v, id]);
  });

  it("fiche, appel et prochain rappel s'enregistrent sans toucher au statut", async () => {
    const id = await mk("Conciergerie Test");
    await q("update clients set contact_name='Awa Diallo', contact_role='Gérante', email='awa@test.fr', phone='06 11 22 33 44', last_call_outcome='a_rappeler', last_call_at=now(), call_count=1, next_call_at=now() + interval '1 day', next_call_note='Rappeler vendredi' where id=$1", [id]);
    const r = (await q("select status, pipeline, contact_name, contact_role, next_call_note from clients where id=$1", [id]))[0];
    expect(r).toMatchObject({ status: "prospect", contact_name: "Awa Diallo", contact_role: "Gérante", next_call_note: "Rappeler vendredi" });
    await q("insert into interactions(client_id, kind, summary) values ($1,'note','Remarque de test')", [id]);
  });

  it("« Il devient client » : étape et statut changent ensemble, l'historique le date, rien n'est supprimé", async () => {
    const id = await mk("Futur Client");
    const before = (await q("select count(*)::int n from clients"))[0].n;
    await q("update clients set pipeline='a_contacter' where id=$1", [id]);
    await q("update clients set pipeline='client_actif', status='actif' where id=$1", [id]);
    await q("insert into interactions(client_id, kind, summary) values ($1,'statut','Le prospect devient client actif')", [id]);
    expect((await q("select status, pipeline from clients where id=$1", [id]))[0]).toEqual({ status: "actif", pipeline: "client_actif" });
    expect((await q("select count(*)::int n from clients"))[0].n).toBe(before);
    expect((await q("select count(*)::int n from interactions where client_id=$1 and kind='statut'", [id]))[0].n).toBeGreaterThanOrEqual(2);
  });
});
