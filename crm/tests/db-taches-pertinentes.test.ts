import { describe, it, expect, beforeAll } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";

const root = path.join(__dirname, "..");
const read = (p: string) => readFileSync(path.join(root, p), "utf8");
let db: PGlite;
const q = async <T = any>(sql: string, params: any[] = []) => (await db.query<T>(sql, params)).rows;
let client: string, invLate: string, invPaid: string, quote: string;
const task = async (title: string, key: string | null, extra = "") => (await q(`insert into jarvis_tasks(agent_key, title, dedupe_key ${extra ? "," + extra.split("=")[0] : ""}) values ('core', $1, $2 ${extra ? "," + extra.split("=")[1] : ""}) returning id`, [title, key]))[0]?.id as string | undefined;

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`create schema auth;
    create function auth.uid() returns uuid language sql stable as $$ select null::uuid $$;
    create function auth.jwt() returns jsonb language sql stable as $$ select '{}'::jsonb $$;
    create role authenticated; create role anon;
    grant usage on schema public to authenticated, anon;
    alter default privileges in schema public grant all on tables to authenticated, anon;
    alter default privileges in schema public grant execute on functions to authenticated, anon;`);
  for (const f of readdirSync(path.join(root, "supabase/migrations")).filter((x) => x.endsWith(".sql") && !x.endsWith("_down.sql") && x <= "0038_conciergerie.sql").sort()) await db.exec(read(`supabase/migrations/${f}`));
  await db.exec(read("supabase/seed.sql"));
  await db.exec("alter table invoices disable trigger user; alter table contracts disable trigger user; delete from contracts");
  client = (await q("insert into clients(name, email) values ('IDF Recyclage','x@example.invalid') returning id"))[0].id;
  invLate = (await q("insert into invoices(client_id, number, status, issue_date, due_date, total_ttc, sent_at, validated_at) values ($1,'F2610-000061','en_retard','2026-10-15','2026-11-15',360,'2026-10-15','2026-10-15') returning id", [client]))[0].id;
  invPaid = (await q("insert into invoices(client_id, number, status, issue_date, due_date, total_ttc, paid_amount, sent_at, validated_at) values ($1,'F2610-000040','paye','2026-10-15','2026-11-13',36,36,'2026-10-15','2026-10-15') returning id", [client]))[0].id;
  quote = (await q("insert into quotes(client_id, number, status) values ($1,'DEV-125','brouillon') returning id", [client]))[0].id;
  // Une tâche existante AVANT la migration : elle ne doit pas être modifiée par elle.
  await q("insert into jarvis_tasks(agent_key, title, dedupe_key) values ('core','Ancienne tâche F2610-000061','vieux:1')");
  await db.exec(read("supabase/migrations/0101_taches_pertinentes.sql"));
});

describe("0101 — tâches pertinentes", () => {
  it("la migration ne modifie aucune ligne existante", async () => {
    const [r] = await q("select entity_id, expires_at, status from jarvis_tasks where dedupe_key = 'vieux:1'");
    expect(r.entity_id).toBeNull(); expect(r.expires_at).toBeNull(); expect(r.status).toBe("todo");
  });

  it("relie la tâche à la facture citée dans le titre, avec le lien", async () => {
    await task("Appeler IDF Recyclage : F2610-000061 (360 € TTC)", "appel:F2610-000061");
    const [r] = await q("select entity_type, entity_id, href from jarvis_tasks where dedupe_key = 'appel:F2610-000061'");
    expect(r.entity_type).toBe("invoice"); expect(r.entity_id).toBe(invLate); expect(r.href).toBe(`/factures/${invLate}`);
  });

  it("ignore les doublons sur la même facture, même avec une clé ou un préfixe différent", async () => {
    await task("Finance · Appeler IDF Recyclage – F2610-000061 (21 j de retard)", "relance:F2610-000061:appel");
    await task("📞 Appeler IDF Recyclage : F2610-000061", null);
    expect((await q("select count(*)::int n from jarvis_tasks where entity_id = $1 and status = 'todo'", [invLate]))[0].n).toBe(1);
    // un autre genre de tâche sur la même facture reste possible
    await task("Envoyer le dernier avis F2610-000061", "avis:F2610-000061");
    expect((await q("select count(*)::int n from jarvis_tasks where entity_id = $1 and status = 'todo'", [invLate]))[0].n).toBe(2);
  });

  it("une tâche sans clé reçoit une clé stable : la même tâche n'est pas créée deux fois", async () => {
    await task("Appeler le comptable pour la TVA", null);
    await task("Appeler le comptable pour la TVA", null);
    expect((await q("select count(*)::int n from jarvis_tasks where title = 'Appeler le comptable pour la TVA'"))[0].n).toBe(1);
  });

  it("donne une date de péremption aux informations et aux alertes datées", async () => {
    await task("ALERTE Airbnb : autorisations modifiées", "commercial:airbnb-2026-11-16");
    await task("Alerte SEA sans intervenant", "alerte:sea:2026-11-14");
    await task("Rédiger le devis Colombes", "devis:colombes");
    const r = await q("select dedupe_key, expires_at from jarvis_tasks where dedupe_key in ('commercial:airbnb-2026-11-16','alerte:sea:2026-11-14','devis:colombes')");
    const by = Object.fromEntries(r.map((x: any) => [x.dedupe_key, x.expires_at]));
    expect(by["commercial:airbnb-2026-11-16"]).not.toBeNull();
    expect(new Date(by["alerte:sea:2026-11-14"]).toISOString().slice(0, 10)).toBe("2026-11-16");
    expect(by["devis:colombes"]).toBeNull();
  });

  it("simulation puis fermeture : facture payée, devis refusé, information périmée ; le reste reste ouvert", async () => {
    await task("Surveiller F2610-000040 (36 €)", "surveiller:F2610-000040");
    await task("Trancher le devis DEV-125", "devis:DEV-125");
    const open = async () => (await q("select dedupe_key from jarvis_tasks where status = 'todo'")).map((x: any) => x.dedupe_key);
    const planned = (await q("select t.dedupe_key, c.reason from jarvis_tasks_to_close() c join jarvis_tasks t on t.id = c.task_id")).map((x: any) => x.dedupe_key);
    expect(planned).toContain("surveiller:F2610-000040"); expect(planned).toContain("alerte:sea:2026-11-14");
    expect(planned).not.toContain("appel:F2610-000061"); expect(planned).not.toContain("devis:DEV-125");
    expect(await open()).toContain("surveiller:F2610-000040");     // la simulation ne ferme rien
    await q("update quotes set status = 'refuse' where id = $1", [quote]);
    const res = (await q("select jarvis_close_resolved_tasks() r"))[0].r;
    expect(res.closed).toBeGreaterThanOrEqual(3);
    const left = await open();
    expect(left).toContain("appel:F2610-000061"); expect(left).toContain("vieux:1"); expect(left).toContain("devis:colombes");
    expect(left).not.toContain("surveiller:F2610-000040"); expect(left).not.toContain("devis:DEV-125");
    const [c] = await q("select status, closed_reason, done_at from jarvis_tasks where dedupe_key = 'surveiller:F2610-000040'");
    expect(c.status).toBe("cancelled"); expect(c.closed_reason).toMatch(/payée/); expect(c.done_at).not.toBeNull();
  });

  it("le rattrapage relie les anciennes tâches ouvertes, et seulement elles", async () => {
    const r = (await q("select jarvis_backfill_task_entities() r"))[0].r;
    expect(r.linked).toBe(1);
    expect((await q("select entity_id from jarvis_tasks where dedupe_key = 'vieux:1'"))[0].entity_id).toBe(invLate);
  });

  it("l'ensemble reste fermable après le retour arrière", async () => {
    await db.exec(read("supabase/migrations/0101_down.sql"));
    const cols = (await q("select column_name from information_schema.columns where table_name = 'jarvis_tasks'")).map((x: any) => x.column_name);
    expect(cols).not.toContain("expires_at");
    await db.exec(read("supabase/migrations/0101_taches_pertinentes.sql"));   // rejouable
  });
});
