import { describe, it, expect, beforeAll } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { chiffrer, dechiffrer, sauvegarder, sqlRestauration, rassembler } from "@/lib/sauvegarde";

const KEY = "une-phrase-de-test-assez-longue-2026";
const dir = path.join(__dirname, "..", "supabase/migrations");
const read = (f: string) => readFileSync(path.join(dir, f), "utf8");
async function base() {
  const db = new PGlite();
  await db.exec(`create schema auth; create function auth.uid() returns uuid language sql as $$ select null::uuid $$; create function auth.jwt() returns jsonb language sql as $$ select '{}'::jsonb $$; create role authenticated; create role anon; create role service_role;`);
  await db.exec(read("0001_schema.sql"));
  await db.exec(readFileSync(path.join(dir, "..", "seed.sql"), "utf8"));
  for (const f of readdirSync(dir).filter((n) => n.endsWith(".sql") && !n.endsWith("_down.sql")).sort().slice(1)) await db.exec(read(f));
  return db;
}
const exporter = (db: PGlite) => async (photos: boolean) => (await db.query<{ r: any }>("select backup_export($1) as r", [photos])).rows[0].r;

describe("chiffrement", () => {
  it("se relit avec la bonne phrase, refuse une autre phrase ou un fichier abîmé", () => {
    const f = chiffrer("Données é €", KEY);
    expect(f.includes(Buffer.from("Données"))).toBe(false);
    expect(dechiffrer(f, KEY)).toBe("Données é €");
    expect(() => dechiffrer(f, KEY + "x")).toThrow(/phrase/i);
    const g = Buffer.from(f); g[g.length - 1] ^= 1;
    expect(() => dechiffrer(g, KEY)).toThrow();
  });
});

describe("envoi", () => {
  const exp = async () => ({ lignes: { clients: 2 }, contenu: '{"clients":[]}' });
  it("n'exporte ni n'envoie rien sans phrase secrète, ou si elle est trop courte", async () => {
    let appels = 0;
    const d = { exporter: async () => { appels++; return exp(); }, envoyer: async () => { appels++; return { sent: true }; }, jour: "2026-12-29", photos: false };
    expect(await sauvegarder({ ...d, phrase: undefined })).toMatchObject({ error: expect.stringContaining("BACKUP_KEY") });
    expect(await sauvegarder({ ...d, phrase: "court" })).toMatchObject({ error: expect.stringContaining("BACKUP_KEY") });
    expect(appels).toBe(0);
  });
  it("n'annonce une réussite que si l'e-mail est parti", async () => {
    const d = { exporter: exp, jour: "2026-12-29", photos: false, phrase: KEY };
    let joint: any;
    expect(await sauvegarder({ ...d, envoyer: async (m) => { joint = m; return { sent: true }; } })).toMatchObject({ fichier: "proclean-2026-12-29.sauvegarde", lignes: 2 });
    expect(dechiffrer(Buffer.from(joint.attachment.bytes), KEY)).toBe('{"clients":[]}');
    expect(await sauvegarder({ ...d, envoyer: async () => ({ sent: false, reason: "refus" }) })).toMatchObject({ error: "refus" });
  });
  it("signale une copie vide au lieu de l'envoyer", async () => {
    const r = await sauvegarder({ envoyer: async () => { throw new Error("ne doit pas partir"); }, exporter: async () => ({ lignes: {}, contenu: "{}" }), jour: "2026-12-29", photos: false, phrase: KEY });
    expect(r).toMatchObject({ error: expect.stringContaining("vide") });
  });
  it("découpe une copie lourde en plusieurs e-mails qui se rassemblent, et échoue si un seul ne part pas", async () => {
    const { randomBytes } = await import("node:crypto");
    const contenu = randomBytes(3000).toString("base64"), recus: { filename: string; bytes: Uint8Array }[] = [];
    const d = { exporter: async () => ({ lignes: { a: 1 }, contenu }), jour: "2026-12-27", photos: true, phrase: KEY, tailleMax: 1200 };
    const r: any = await sauvegarder({ ...d, envoyer: async (m) => { recus.push(m.attachment); return { sent: true }; } });
    expect(r.envois).toBe(recus.length);
    expect(recus.length).toBeGreaterThan(1);
    expect(recus[0].filename).toBe(`proclean-2026-12-27-photos.1sur${recus.length}.sauvegarde`);
    expect(dechiffrer(rassembler(recus.map((x) => ({ nom: x.filename, bytes: Buffer.from(x.bytes) })).reverse()), KEY)).toBe(contenu);
    expect(() => rassembler([{ nom: recus[0].filename, bytes: Buffer.from(recus[0].bytes) }])).toThrow(/manque/);
    let n = 0;
    expect(await sauvegarder({ ...d, envoyer: async () => (++n === 2 ? { sent: false, reason: "refus" } : { sent: true }) })).toMatchObject({ error: expect.stringContaining("refus") });
  });
  it("refuse au-delà de dix envois", async () => {
    const { randomBytes } = await import("node:crypto");
    const r = await sauvegarder({ exporter: async () => ({ lignes: { a: 1 }, contenu: randomBytes(9000).toString("base64") }), envoyer: async () => { throw new Error("ne doit pas partir"); }, jour: "2026-12-27", photos: true, phrase: KEY, tailleMax: 500 });
    expect(r).toMatchObject({ error: expect.stringContaining("lourde") });
  });
});

describe("restauration réelle", () => {
  let db: PGlite, client: string, inv: string, contenu: string;
  const q = async (sql: string, p: any[] = []) => (await db.query<any>(sql, p)).rows;
  beforeAll(async () => {
    db = await base();
    client = (await q("insert into clients(name) values ('L''Été $$ \"SA\"') returning id"))[0].id;
    inv = (await q("insert into invoices(client_id, subject) values ($1,'Ménage') returning id", [client]))[0].id;
    await q("insert into invoice_lines(invoice_id, description, unit_price_ht) values ($1,'Passage',129.17)", [inv]);
    await q("select validate_invoice($1)", [inv]);
    const e = await exporter(db)(false);
    contenu = dechiffrer(chiffrer(e.contenu, KEY), KEY);
  }, 60_000);

  it("la copie contient toutes les tables, sauf les photos et les codes de connexion, et pas le secret d'automatisation", async () => {
    const t = Object.keys(JSON.parse(contenu)).sort();
    const toutes = (await q("select tablename from pg_tables where schemaname='public'")).map((r) => r.tablename);
    expect(toutes.filter((x) => !t.includes(x)).sort()).toEqual(["cleaning_job_photos", "listing_ref_photos", "login_codes", "mission_photos", "oauth_codes", "site_media"]);
    expect(contenu).not.toContain("automation_secret");
    const p = await exporter(db)(true);
    expect(Object.keys(JSON.parse(p.contenu)).sort()).toEqual(["cleaning_job_photos", "listing_ref_photos", "mission_photos", "site_media"]);
  });
  it("personne d'autre que le service ne peut exporter", async () => {
    const [r] = await q("select has_function_privilege('anon','backup_export(boolean)','execute') a, has_function_privilege('authenticated','backup_export(boolean)','execute') b, has_function_privilege('service_role','backup_export(boolean)','execute') c");
    expect(r).toEqual({ a: false, b: false, c: true });
  });
  it("mode manquantes : ramène ce qui a été supprimé sans toucher au reste", async () => {
    const avant = await q("select * from invoices where id=$1", [inv]), lignes = await q("select * from invoice_lines where invoice_id=$1", [inv]);
    await db.exec("set session_replication_role = replica");
    await q("delete from invoice_lines where invoice_id=$1", [inv]); await q("delete from invoices where id=$1", [inv]); await q("delete from clients where id=$1", [client]);
    await db.exec("set session_replication_role = origin");
    const autre = (await q("insert into clients(name) values ('Arrivé après la copie') returning id"))[0].id;
    await db.exec(sqlRestauration(contenu, "manquantes"));
    expect(await q("select * from invoices where id=$1", [inv])).toEqual(avant);
    expect(await q("select * from invoice_lines where invoice_id=$1", [inv])).toEqual(lignes);
    expect((await q("select name from clients where id=$1", [client]))[0].name).toBe("L'Été $$ \"SA\"");
    expect(await q("select id from clients where id=$1", [autre])).toHaveLength(1);
    expect((await q("select current_setting('session_replication_role') r"))[0].r).toBe("origin");
  });
  it("mode complet : une base neuve devient identique à la copie, et continue de fonctionner", async () => {
    const neuve = await base();
    await neuve.exec(sqlRestauration(contenu, "complet"));
    const e = await exporter(neuve)(false);
    const tri = (s: string) => Object.fromEntries(Object.entries(JSON.parse(s)).map(([k, v]) => [k, (v as any[]).map((x) => JSON.stringify(x)).sort()]));
    expect(tri(e.contenu)).toEqual(tri(contenu));
    expect((await neuve.query<any>("select automation_secret s from app_settings")).rows[0].s).toBeTruthy();
    await neuve.query("insert into clients(name) values ('Suivant')");
    await neuve.query("update clients set name='Suivant 2' where name='Suivant'");
  }, 60_000);
});
