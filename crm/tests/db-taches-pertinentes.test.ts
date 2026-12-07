import { describe, it, expect, beforeAll } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";

const root = path.join(__dirname, "..");
const read = (p: string) => readFileSync(path.join(root, p), "utf8");
let db: PGlite;
const q = async <T = any>(sql: string, params: any[] = []) => (await db.query<T>(sql, params)).rows;
let client: string, invLate: string, invPaid: string, invB: string, quote: string;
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
  invB = (await q("insert into invoices(client_id, number, status, issue_date, due_date, total_ttc, sent_at, validated_at) values ($1,'F2610-000099','envoye','2026-12-01','2026-12-31',120,'2026-12-01','2026-12-01') returning id", [client]))[0].id;
  quote = (await q("insert into quotes(client_id, number, status) values ($1,'DEV-125','brouillon') returning id", [client]))[0].id;
  // Une tâche existante AVANT la migration : elle ne doit pas être modifiée par elle.
  await q("insert into jarvis_tasks(agent_key, title, dedupe_key) values ('core','Ancienne tâche F2610-000061','vieux:1')");
  // Une tâche ancienne qui cite plusieurs devis : le rattrapage ne doit pas la rattacher au premier.
  await q("insert into jarvis_tasks(agent_key, title, dedupe_key) values ('core','Trancher les devis en attente : DEV-125, 121, 129, 130','vieux:multi')");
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

  // ── Correction 1 : la règle « date dans la clé + 2 jours » ne vise que les informations ──
  it("une tâche d'action n'expire pas à cause d'une date dans sa clé ; une information de priorité basse, si", async () => {
    await task("Tiime : annuler facture Despic 391,20 €", "journee:2026-11-10:tiime-despic");
    await task("Tiime : annuler facture Despic (haute)", "brief:2026-11-10:tiime-haute", "priority='haute'");
    await task("Résumé de la journée", "journee:2026-11-10:resume", "priority='basse'");
    await task("Rédiger le devis Bezons", "ops:2026-11-10:bezons");   // priorité normale, titre sans mot d'information
    const r = await q("select dedupe_key, expires_at from jarvis_tasks where dedupe_key in ('journee:2026-11-10:tiime-despic','brief:2026-11-10:tiime-haute','journee:2026-11-10:resume','ops:2026-11-10:bezons')");
    const by = Object.fromEntries(r.map((x: any) => [x.dedupe_key, x.expires_at]));
    expect(by["journee:2026-11-10:tiime-despic"]).toBeNull();
    expect(by["brief:2026-11-10:tiime-haute"]).toBeNull();
    expect(by["ops:2026-11-10:bezons"]).toBeNull();
    expect(new Date(by["journee:2026-11-10:resume"]).toISOString().slice(0, 10)).toBe("2026-11-12");
    const planned = (await q("select t.dedupe_key from jarvis_tasks_to_close() c join jarvis_tasks t on t.id = c.task_id")).map((x: any) => x.dedupe_key);
    expect(planned).toContain("journee:2026-11-10:resume");
    expect(planned).not.toContain("journee:2026-11-10:tiime-despic");
  });

  it("une alerte vit 30 jours (et non 14) ; « à surveiller » reste à 14 jours", async () => {
    await task("ALERTE : contrat à vérifier", "alerte-contrat");
    await task("Surveiller le paiement du client X", "surveiller:x");
    const days = async (k: string) => Number((await q("select extract(epoch from (expires_at - now())) / 86400 as d from jarvis_tasks where dedupe_key = $1", [k]))[0].d as unknown as number);
    expect(await days("alerte-contrat")).toBeGreaterThan(29); expect(await days("alerte-contrat")).toBeLessThanOrEqual(30);
    expect(await days("surveiller:x")).toBeGreaterThan(13); expect(await days("surveiller:x")).toBeLessThanOrEqual(14);
  });

  // ── Correction 2 : un seul numéro cité, sinon aucun rattachement ──
  it("plusieurs numéros cités : la tâche n'est rattachée à aucun, et la fermeture ne la touche pas", async () => {
    await task("Trancher les devis en attente : DEV-125, 121, 129, 130", "devis:multi");
    await task("Comparer F2610-000061 et F2610-000040", "compare:deux-factures");
    await task("Relancer DEV-125 (3 500 €, 12 j de silence)", "devis:un-seul-125");
    const r = await q("select dedupe_key, entity_id, href from jarvis_tasks where dedupe_key in ('devis:multi','compare:deux-factures','devis:un-seul-125')");
    const by = Object.fromEntries(r.map((x: any) => [x.dedupe_key, x]));
    expect(by["devis:multi"].entity_id).toBeNull(); expect(by["devis:multi"].href).toBeNull();
    expect(by["compare:deux-factures"].entity_id).toBeNull();
    expect(by["devis:un-seul-125"].entity_id).toBe(quote);                  // un seul numéro : toujours rattachée
    expect((await q("select jarvis_count_cited_numbers('DEV-125, 3500 € HT') n"))[0].n).toBe(1);
    expect((await q("select jarvis_count_cited_numbers('DEV-125 à 130') n"))[0].n).toBe(2);
    expect((await q("select jarvis_count_cited_numbers('DEV-125 et DEV-126') n"))[0].n).toBe(2);
  });

  // ── Correction 3 : les doublons ignorés sont tracés, et un doublon moins prioritaire ne cache pas une tâche plus urgente ──
  it("un doublon ignoré laisse une trace dans le journal ; une tâche plus urgente n'est pas ignorée", async () => {
    const trace = async () => (await q("select count(*)::int n from audit_log where action = 'tache.doublon_ignore'"))[0].n as number;
    const before = await trace();
    await task("Appeler le client F2610-000099", "appel:F2610-000099");
    await task("Appeler à nouveau le client F2610-000099", "appel2:F2610-000099", "priority='basse'");
    expect(await trace()).toBe(before + 1);
    const [t] = await q("select details from audit_log where action = 'tache.doublon_ignore' order by id desc limit 1");
    expect(t.details.dedupe_key).toBe("appel2:F2610-000099"); expect(t.details.title).toMatch(/à nouveau/);
    expect((await q("select count(*)::int n from jarvis_tasks where entity_id = $1 and status = 'todo'", [invB]))[0].n).toBe(1);
    await task("Appeler en urgence le client F2610-000099", "appel3:F2610-000099", "priority='haute'");
    expect((await q("select count(*)::int n from jarvis_tasks where entity_id = $1 and status = 'todo'", [invB]))[0].n).toBe(2);
    expect(await trace()).toBe(before + 1);
    // doublon sans clé : tracé aussi
    await task("Appeler le comptable pour la TVA", null);
    expect(await trace()).toBe(before + 2);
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
    expect(left).toContain("devis:multi");                               // cite plusieurs devis, dont DEV-125 refusé : reste ouverte
    expect(left).toContain("journee:2026-11-10:tiime-despic");           // tâche d'action : jamais fermée par une simple date
    expect(left).not.toContain("surveiller:F2610-000040"); expect(left).not.toContain("devis:DEV-125");
    const [c] = await q("select status, closed_reason, done_at from jarvis_tasks where dedupe_key = 'surveiller:F2610-000040'");
    expect(c.status).toBe("cancelled"); expect(c.closed_reason).toMatch(/payée/); expect(c.done_at).not.toBeNull();
  });

  // ── Vérification 4 : le déclencheur d'audit existant ne gêne pas la fermeture, et les droits sont ceux attendus ──
  it("la fermeture passe par le déclencheur d'audit jarvis_tasks_audit et y laisse sa trace", async () => {
    const [trg] = await q("select count(*)::int n from pg_trigger where tgname = 'jarvis_tasks_audit' and not tgisinternal");
    expect(trg.n).toBe(1);
    const [c] = await q("select id from jarvis_tasks where dedupe_key = 'surveiller:F2610-000040'");
    const log = await q("select changes from change_log where table_name = 'jarvis_tasks' and row_id = $1 and action = 'update'", [c.id]);
    expect(log.length).toBeGreaterThanOrEqual(1);
    expect(JSON.stringify(log.map((l: any) => l.changes))).toContain("cancelled");
  });

  it("appelée sans utilisateur (rôle service_role) la fermeture passe ; par un utilisateur qui n'est pas le patron, ACCES_REFUSE", async () => {
    expect((await q("select jarvis_close_resolved_tasks() r"))[0].r.closed).toBeGreaterThanOrEqual(0);   // auth.uid() est nul dans ce banc d'essai
    await db.exec("create or replace function auth.uid() returns uuid language sql stable as $$ select '00000000-0000-0000-0000-000000000001'::uuid $$");
    try {
      await expect(q("select jarvis_close_resolved_tasks()")).rejects.toThrow(/ACCES_REFUSE/);
      await expect(q("select jarvis_backfill_task_entities()")).rejects.toThrow(/ACCES_REFUSE/);
    } finally {
      await db.exec("create or replace function auth.uid() returns uuid language sql stable as $$ select null::uuid $$");
    }
  });

  it("le rattrapage relie les anciennes tâches ouvertes, et seulement elles", async () => {
    const r = (await q("select jarvis_backfill_task_entities() r"))[0].r;
    expect(r.linked).toBe(1);                                              // « vieux:multi » (plusieurs devis) n'est pas relié
    expect((await q("select entity_id from jarvis_tasks where dedupe_key = 'vieux:multi'"))[0].entity_id).toBeNull();
    expect((await q("select entity_id from jarvis_tasks where dedupe_key = 'vieux:1'"))[0].entity_id).toBe(invLate);
  });

  it("l'ensemble reste fermable après le retour arrière", async () => {
    await db.exec(read("supabase/migrations/0101_down.sql"));
    const cols = (await q("select column_name from information_schema.columns where table_name = 'jarvis_tasks'")).map((x: any) => x.column_name);
    expect(cols).not.toContain("expires_at");
    await db.exec(read("supabase/migrations/0101_taches_pertinentes.sql"));   // rejouable
  });
});
