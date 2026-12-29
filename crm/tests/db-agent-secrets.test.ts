import { describe, it, expect, beforeAll } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import path from "node:path";

// Le lien « accès complet » de l'assistant : données métier oui, secrets et droits d'accès non.
const root = path.join(__dirname, "..");
const read = (p: string) => readFileSync(path.join(root, p), "utf8");
let db: PGlite;
const q = async <T = any>(sql: string, params: any[] = []) => (await db.query<T>(sql, params)).rows;
const TOKEN = "c".repeat(64);
const admin = async (op: string, args: object = {}) => (await q("select agent_admin_api($1,$2,$3::jsonb) r", [TOKEN, op, JSON.stringify(args)]))[0].r;
const refused = (op: string, args: object, re = /TABLE_INTERDITE|ARGUMENT/) => expect(admin(op, args)).rejects.toThrow(re);
const all = readdirSync(path.join(root, "supabase/migrations")).filter((x) => x.endsWith(".sql") && !x.endsWith("_down.sql")).sort();

const BLOCKED = ["accountants", "agent_connectors", "oauth_clients", "oauth_codes", "app_secrets", "vapid_keys", "login_passwords", "login_codes", "access_tokens", "calendar_feed", "concierge_feed_links", "cleaner_push"];
const READ_ONLY = ["team_members", "partner_access", "signature_requests", "audit_log", "change_log", "email_log", "counters", "agent_presence"];
const SECRET = /token|secret|password|pass_hash|code_hash|private_key|key_hash|p256dh/;

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`create schema auth; create function auth.uid() returns uuid language sql as $$ select null::uuid $$; create function auth.jwt() returns jsonb language sql as $$ select '{}'::jsonb $$; create role authenticated; create role anon;
    grant usage on schema public to authenticated, anon; alter default privileges in schema public grant all on tables to authenticated, anon; alter default privileges in schema public grant execute on functions to authenticated, anon;`);
  for (const f of all) await db.exec(read(`supabase/migrations/${f}`));
  await db.exec("insert into app_settings(id) values (true) on conflict do nothing");
  await db.exec("update app_settings set automation_secret = 'SECRET-AUTO', company_iban = 'FR76TEST'");
  await db.exec("insert into app_secrets(key, value) values ('k', 'SECRET-APP') on conflict (key) do nothing");
  await db.exec("insert into staff(full_name, agent_token_hash) values ('Agent Test', 'SECRET-HASH')");
  await db.exec("insert into change_log(actor, table_name, row_id, action, changes) values ('test', 'staff', gen_random_uuid(), 'delete', '{\"full_name\":\"X\",\"agent_token_hash\":\"SECRET-HASH\",\"nested\":{\"code_hash\":\"SECRET-CODE\"}}')");
  await q("insert into agent_connectors(agent_key, token_hash, full_access) values ('core',$1,true)", [createHash("sha256").update(TOKEN).digest("hex")]);
}, 120_000);

describe("secrets et droits d'accès fermés à l'assistant", () => {
  it.each(BLOCKED)("%s : ni lecture ni écriture, absente du schéma", async (table) => {
    await refused("db_read", { table }, /TABLE_INTERDITE/);
    await refused("db_write", { table, action: "delete", filters: { created_at: null } }, /TABLE_INTERDITE/);
    expect((await admin("db_schema")).map((t: any) => t.table)).not.toContain(table);
  });
  it.each(READ_ONLY)("%s : lecture seule", async (table) => {
    expect((await admin("db_read", { table })).table).toBe(table);
    await refused("db_write", { table, action: "delete", filters: { id: null } }, /TABLE_INTERDITE/);
  });
  it("aucune valeur secrète ne sort, même imbriquée ou dans l'historique", async () => {
    const out = JSON.stringify([await admin("db_read", { table: "app_settings" }), await admin("db_read", { table: "staff" }), await admin("db_read", { table: "change_log", limit: 200 })]);
    expect(out).not.toMatch(/SECRET-/);
    expect(out).toContain("FR76TEST"); // l'IBAN reste lisible (il figure sur les factures)
    expect(out).toContain("Agent Test");
  });
  it("les retours d'écriture ne contiennent pas de secret", async () => {
    const r = await admin("db_write", { table: "staff", action: "update", values: { zone: "95" }, filters: { full_name: "Agent Test" } });
    expect(r.lignes).toBe(1);
    expect(JSON.stringify(r)).not.toMatch(/SECRET-|token_hash/);
  });
  it("on ne peut ni deviner un secret par filtre ou tri, ni l'écrire", async () => {
    await refused("db_read", { table: "staff", filters: { agent_token_hash: { ilike: "SECRET%" } } });
    await refused("db_read", { table: "staff", order: "agent_token_hash" });
    await refused("db_read", { table: "change_log", filters: { changes: { ilike: "%SECRET%" } } });
    await refused("db_write", { table: "staff", action: "update", values: { agent_token_hash: "x" }, filters: { full_name: "Agent Test" } });
  });
  it("IBAN et rattachement de compte ne sont pas modifiables", async () => {
    await refused("db_write", { table: "cleaners", action: "update", values: { iban: "FR00" }, filters: { full_name: "x" } });
    await refused("db_write", { table: "staff", action: "update", values: { user_id: null }, filters: { full_name: "Agent Test" } });
    await refused("db_write", { table: "app_settings", action: "update", values: { owner_email: "a@b.invalid" }, filters: { id: true } });
  });
  it("les réglages restent modifiables, mais ni créés, ni supprimés, ni pour les colonnes protégées", async () => {
    const r = await admin("db_write", { table: "app_settings", action: "update", values: { billing_requires_validation: true }, filters: { id: true } });
    expect(r.lignes).toBe(1);
    expect(JSON.stringify(r)).not.toMatch(/SECRET-|automation_secret/);
    await refused("db_write", { table: "app_settings", action: "delete", filters: { id: true } }, /TABLE_INTERDITE/);
    await refused("db_write", { table: "app_settings", action: "insert", values: { company_name: "x" } }, /TABLE_INTERDITE/);
    for (const values of [{ automation_secret: "x" }, { company_iban: "FR00" }, { company_bic: "X" }])
      await refused("db_write", { table: "app_settings", action: "update", values, filters: { id: true } }, /ARGUMENT/);
  });
  it("le schéma ne nomme aucune colonne secrète", async () => {
    const names = (await admin("db_schema")).flatMap((t: any) => t.colonnes.map((c: any) => c.nom));
    expect(names.filter((n: string) => SECRET.test(n))).toEqual([]);
  });
  it("les données métier restent lisibles et modifiables", async () => {
    const c = await admin("db_write", { table: "clients", action: "insert", values: { name: "Client Test" } });
    expect(c.resultat[0].name).toBe("Client Test");
    expect((await admin("db_read", { table: "clients", filters: { name: { ilike: "%test%" } } })).total).toBe(1);
  });
  it("le script de retour puis la migration se rejouent", async () => {
    await db.exec(read("supabase/migrations/0113_down.sql"));
    expect((await admin("db_read", { table: "app_secrets" })).total).toBeGreaterThan(0);
    await db.exec(read("supabase/migrations/0113_agent_secrets.sql"));
    await db.exec(read("supabase/migrations/0113_agent_secrets.sql"));
    await refused("db_read", { table: "app_secrets" }, /TABLE_INTERDITE/);
  });
});
