import { describe, it, expect, beforeAll } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import path from "node:path";

const root = path.join(__dirname, "..");
const read = (p: string) => readFileSync(path.join(root, p), "utf8");
let db: PGlite;
const q = async <T = any>(sql: string, params: any[] = []) => (await db.query<T>(sql, params)).rows;
const hash = (t: string) => createHash("sha256").update(t).digest("hex");
const TA = "a".repeat(64);
let A: string, client: string;

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`create schema auth; create function auth.uid() returns uuid language sql as $$ select null::uuid $$; create function auth.jwt() returns jsonb language sql as $$ select '{}'::jsonb $$; create role authenticated; create role anon;
    grant usage on schema public to authenticated, anon; alter default privileges in schema public grant all on tables to authenticated, anon; alter default privileges in schema public grant execute on functions to authenticated, anon;`);
  for (const f of readdirSync(path.join(root, "supabase/migrations")).filter((x) => x.endsWith(".sql") && !x.endsWith("_down.sql") && x <= "0038_conciergerie.sql").sort()) await db.exec(read(`supabase/migrations/${f}`));
  await db.exec(read("supabase/seed.sql"));
  for (const f of ["0044_nettoyeurs.sql", "0045_nettoyeurs_suite.sql", "0046_reservations.sql", "0047_nettoyeurs_uber.sql", "0048_nettoyeurs_en_ligne.sql", "0049_vapid.sql", "0050_nettoyeurs_automatismes.sql", "0069_application_plus_rapide.sql", "0102_nettoyeur_distance_unique.sql", "0103_nettoyeur_secteur_temporaire.sql"]) await db.exec(read(`supabase/migrations/${f}`));
  // colonnes ajoutées par les migrations 0054/0056/0083 (non chargées ici)
  await db.exec("alter table cleaning_jobs add column if not exists rooms text[]; alter table cleaning_jobs add column if not exists checklist jsonb; alter table cleaning_jobs add column if not exists est_minutes int; alter table marketplace_settings add column if not exists linen_bonus numeric default 10; insert into marketplace_settings default values on conflict do nothing");
  client = (await q("insert into clients(name) values ('Propriétaire') returning id"))[0].id;
  // Adresse à Pontoise ; position GPS récente à 48 km de là (Beauvais environ).
  A = (await q("insert into cleaners(full_name,email,departments,status,token_hash,lat,lng,radius_km,online,last_lat,last_lng,last_seen_at) values ('Léa','lea@exemple.test','{95}','actif',$1,49.05,2.10,15,true,49.43,2.08,now()) returning id", [hash(TA)]))[0].id as string;
});
const job = async (lat: number, lng: number, start: string, end: string, offsetDays = 0, title = "Studio démo") =>
  (await q("insert into cleaning_jobs(client_id,title,job_date,window_start,window_end,postal_code,city,price_ht,cleaner_amount,lat,lng,created_at) values ($1,$2,(now() at time zone 'Europe/Paris')::date + $3::int,$4,$5,'95300','Pontoise',100,75,$6,$7, now() - interval '1 hour') returning id", [client, title, offsetDays, start, end, lat, lng]))[0].id as string;
const open = async () => (await q("select cleaner_open_jobs($1) r", [TA]))[0].r as { jobs: any[]; outside: number; distance_from: string };

describe("0102 — distance unique, rayon, créneaux passés", () => {
  it("même distance en ligne et hors ligne, mesurée depuis l'adresse, même avec un GPS à 48 km", async () => {
    await job(49.0553, 2.0991, "00:00", "23:59", 1);
    const on = (await open()).jobs[0].distance_km;
    await q("update cleaners set online = false where id = $1", [A]);
    const off = (await open()).jobs[0].distance_km;
    await q("update cleaners set online = true where id = $1", [A]);
    expect(on).toBe(off);
    expect(on).toBeLessThan(2);
    expect((await open()).distance_from).toBe("adresse");
  });
  it("ne propose pas un ménage hors rayon, et le compte comme « plus loin »", async () => {
    await job(49.43, 2.08, "00:00", "23:59", 1, "Trop loin");
    const r = await open();
    expect(r.jobs.map((j) => j.title)).not.toContain("Trop loin");
    expect(r.outside).toBeGreaterThanOrEqual(1);
  });
  it("« mieux placé » (rank) seulement dans le rayon", async () => {
    const r = await open();
    for (const j of r.jobs) if (j.rank != null) expect(j.distance_km).toBeLessThanOrEqual(15);
  });
  it("masque le créneau du jour déjà fini, garde un créneau à venir aujourd'hui", async () => {
    await job(49.0553, 2.0991, "00:00", "00:01", 0, "Périmé");
    await job(49.0553, 2.0991, "00:00", "23:59", 0, "Encore possible");
    const t = (await open()).jobs.map((j) => j.title);
    expect(t).not.toContain("Périmé");
    expect(t).toContain("Encore possible");
  });
});

describe("0103 — secteur temporaire", () => {
  it("« Travailler ici » met l'adresse de côté, « Revenir » la rend", async () => {
    await q("update cleaners set postal_code='95300', city='Pontoise', address_line='1 rue A' where id=$1", [A]);
    await q("select cleaner_set_zone($1,'75008','Paris 8',48.87,2.31)", [TA]);
    const st = (await q("select cleaner_zone_state($1) s", [TA]))[0].s;
    expect(st).toMatchObject({ temporary: true, home: "Pontoise 95300" });
    await q("select cleaner_set_zone($1,'75009','Paris 9',48.88,2.34)", [TA]);   // un second changement n'écrase pas l'origine
    expect((await q("select cleaner_zone_state($1) s", [TA]))[0].s.home).toBe("Pontoise 95300");
    await q("select cleaner_reset_zone($1)", [TA]);
    const c = (await q("select postal_code, city, address_line, home_zone from cleaners where id=$1", [A]))[0];
    expect(c).toMatchObject({ postal_code: "95300", city: "Pontoise", address_line: "1 rue A", home_zone: null });
    expect((await q("select cleaner_zone_state($1) s", [TA]))[0].s.temporary).toBe(false);
  });
});

describe("0102 — fiche détail", () => {
  it("la liste donne pièces, tâches et prime de lavage, sans adresse", async () => {
    await q("update cleaning_jobs set rooms=array['Cuisine','Chambre'], est_minutes=90, checklist='[{\"label\":\"Aérer\",\"done\":false}]'::jsonb where status='ouverte'");
    const r = (await q("select cleaner_open_jobs($1) r", [TA]))[0].r;
    const j = r.jobs[0];
    expect(j.rooms).toEqual(["Cuisine", "Chambre"]);
    expect(j.tasks).toEqual(["Aérer"]);
    expect(j.est_minutes).toBe(90);
    expect(Number(j.linen_prime)).toBeGreaterThanOrEqual(0);
    expect(j).not.toHaveProperty("address");
  });
});

describe("0104 — prime de lavage visible", () => {
  it("le nettoyeur lit le montant de la prime", async () => {
    await db.exec(read("supabase/migrations/0104_nettoyeur_prime_linge.sql"));
    await q("update marketplace_settings set linen_bonus = 12");
    expect(Number((await q("select cleaner_linen_prime($1) v", [TA]))[0].v)).toBe(12);
  });
});
