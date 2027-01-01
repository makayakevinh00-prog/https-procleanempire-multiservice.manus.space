import { beforeAll, describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { addDays, parisToday } from "@/lib/domain/dates";

const dir = path.join(__dirname, "..", "supabase/migrations");
const read = (p: string) => readFileSync(path.join(__dirname, "..", p), "utf8");
const iso = (n: number) => addDays(parisToday(), n);
let db: PGlite, secret = "", listing = "", cal = "";
const q = async <T = any>(sql: string, params: any[] = []) => (await db.query<T>(sql, params)).rows;
const ev = (...l: [string, number, number][]) => JSON.stringify(l.map(([uid, a, b]) => ({ uid, checkIn: iso(a), checkOut: iso(b), summary: "Reserved" })));
const main = async (...l: [string, number, number][]) => (await q("select automation_concierge_apply($1,$2,$3) r", [secret, listing, ev(...l)]))[0].r;
const extra = async (...l: [string, number, number][]) => (await q("select automation_concierge_apply_calendar($1,$2,$3) r", [secret, cal, ev(...l)]))[0].r;
/** Ce que voient les nettoyeurs : jour de chaque ménage proposé. */
const open = async () => (await q("select (job_date - $1::date)::int d from cleaning_jobs where listing_id=$2 and status='ouverte' order by 1", [iso(0), listing])).map((r) => r.d);

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`create schema auth; create function auth.uid() returns uuid language sql as $$ select null::uuid $$; create function auth.jwt() returns jsonb language sql as $$ select '{}'::jsonb $$; create role authenticated; create role anon;`);
  await db.exec(read("supabase/migrations/0001_schema.sql"));
  await db.exec(read("supabase/seed.sql"));
  for (const f of readdirSync(dir).filter((x) => x.endsWith(".sql") && !x.endsWith("_down.sql")).sort().slice(1)) await db.exec(read(`supabase/migrations/${f}`));
  secret = (await q("select automation_secret s from app_settings"))[0].s;
  await q("update marketplace_settings set auto_publish = true");
  const c = (await q("insert into clients(name, postal_code, city) values ('Propriétaire Essai','95300','Pontoise') returning id"))[0].id;
  listing = (await q("insert into concierge_listings(name, client_id, cleaning_price_ht, platform, ical_url) values ('Studio', $1, 60, 'airbnb', 'https://www.airbnb.fr/a.ics') returning id", [c]))[0].id;
  cal = (await q("insert into concierge_calendars(listing_id, platform, ical_url) values ($1,'booking','https://ical.booking.com/b.ics') returning id", [listing]))[0].id;
}, 120_000);

describe("calendriers des clients → application des nettoyeurs", () => {
  it("les départs des deux plateformes deviennent des ménages proposés, jusqu'à 6 mois", async () => {
    await main(["a1", 2, 5], ["a2", 90, 95], ["a3", 200, 210]);
    await extra(["b1", 10, 12]);
    expect(await open()).toEqual([5, 12, 95]);
  });
  it("relire le calendrier principal n'annule plus les séjours de Booking, et inversement", async () => {
    await main(["a1", 2, 5], ["a2", 90, 95]);
    await extra(["b1", 10, 12]);
    await main(["a1", 2, 5], ["a2", 90, 95]);
    expect(await open()).toEqual([5, 12, 95]);
  });
  it("le même départ annoncé par deux plateformes : un seul ménage", async () => {
    await extra(["b1", 10, 12], ["echo", 2, 5]);
    await main(["a1", 2, 5], ["a2", 90, 95]);
    expect(await open()).toEqual([5, 12, 95]);
  });
  it("une vraie annulation retire le ménage ; si l'autre plateforme garde le départ, il reste", async () => {
    await main(["a2", 90, 95]);
    expect(await open()).toEqual([5, 12, 95]); // repris par l'écho Booking
    await extra(["b1", 10, 12]);
    await main(["a2", 90, 95]);
    expect(await open()).toEqual([12, 95]);
  });
  it("un séjour qui réapparaît remet son ménage en ligne", async () => {
    await extra();
    expect(await open()).toEqual([95]);
    await extra(["b1", 11, 13]);
    expect(await open()).toEqual([13, 95]);
  });
  it("un ménage annulé à la main par le patron ne revient pas tout seul", async () => {
    await q("update interventions set stage='annulee' where id in (select intervention_id from cleaning_jobs where listing_id=$1 and job_date=$2)", [listing, iso(13)]);
    await q("update cleaning_jobs set status='annulee' where listing_id=$1 and job_date=$2", [listing, iso(13)]);
    await extra(["b1", 11, 13]);
    expect(await open()).toEqual([95]);
  });
  it("une date choisie à la main par le patron n'est pas déplacée", async () => {
    const set = (d: number, note: string | null) => q("update interventions set scheduled_date=$2, notes=$3 where title='Ménage — Studio' and stage='planifiee' and client_id=(select client_id from concierge_listings where id=$1)", [listing, iso(d), note]);
    await set(96, "[date fixée à la main]");
    await main(["a2", 90, 95]);
    expect((await q("select (scheduled_date - $1::date)::int d from interventions where stage='planifiee'", [iso(0)])).map((r) => r.d)).toEqual([96]);
    await set(96, null);
    await main(["a2", 90, 95]);
    expect(await open()).toEqual([95]);
  });
  it("un calendrier retiré ou un mauvais secret ne fait rien", async () => {
    expect((await q("select automation_concierge_apply_calendar($1, gen_random_uuid(), '[]') r", [secret]))[0].r).toEqual({ created: 0 });
    await expect(q("select automation_concierge_calendars('faux')")).rejects.toThrow(/ACCES_REFUSE/);
  });
  it("le retour arrière puis la remise en place fonctionnent", async () => {
    await db.exec(read("supabase/migrations/0121_down.sql"));
    await db.exec(read("supabase/migrations/0121_tous_les_calendriers.sql"));
    await main(["a2", 90, 95]);
    expect(await open()).toEqual([95]);
  });
});
