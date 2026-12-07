import { describe, it, expect, beforeAll } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import path from "node:path";
import { addDays, parisToday } from "../src/lib/domain/dates";

const root = path.join(__dirname, "..");
const read = (p: string) => readFileSync(path.join(root, p), "utf8");
let db: PGlite;
const q = async <T = any>(sql: string, params: any[] = []) => (await db.query<T>(sql, params)).rows;
const fails = (sql: string, params: any[], re: RegExp) => expect(db.query(sql, params)).rejects.toThrow(re);
const hash = (t: string) => createHash("sha256").update(t).digest("hex");
const P1 = "c".repeat(64), P2 = "d".repeat(64), P3 = "f".repeat(64), TA = "a".repeat(64), TB = "b".repeat(64);
const iso = (n: number) => addDays(parisToday(), n);
let c1: string, c2: string, l1: string, l2: string, A: string, B: string, secret: string;

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`create schema auth; create function auth.uid() returns uuid language sql as $$ select null::uuid $$; create function auth.jwt() returns jsonb language sql as $$ select '{}'::jsonb $$; create role authenticated; create role anon;
    grant usage on schema public to authenticated, anon; alter default privileges in schema public grant all on tables to authenticated, anon; alter default privileges in schema public grant execute on functions to authenticated, anon;`);
  const files = readdirSync(path.join(root, "supabase/migrations")).filter((x) => x.endsWith(".sql") && !x.endsWith("_down.sql") && x <= "0105_conciergerie_planning.sql").sort();
  for (const f of files) {
    await db.exec(read(`supabase/migrations/${f}`));
    if (f === "0001_schema.sql") await db.exec(read("supabase/seed.sql").slice(0, 0));
  }
  secret = (await q("select automation_secret from app_settings where id"))[0].automation_secret;
  c1 = (await q("insert into clients(name) values ('Conciergerie Un') returning id"))[0].id;
  c2 = (await q("insert into clients(name) values ('Conciergerie Deux') returning id"))[0].id;
  await q("insert into partner_access(client_id, token_hash) values ($1,$2), ($3,$4)", [c1, hash(P1), c2, hash(P2)]);
  l1 = (await q("insert into concierge_listings(name, client_id, cleaning_price_ht, platform) values ('Studio Un', $1, 55, 'airbnb') returning id", [c1]))[0].id;
  l2 = (await q("insert into concierge_listings(name, client_id, cleaning_price_ht, platform) values ('Studio Deux', $1, 50, 'airbnb') returning id", [c2]))[0].id;
  A = (await q("insert into cleaners(full_name, email, siret, departments, status, token_hash, online, iban) values ('Léa Martin','lea@x.test','12345678900011','{95}','actif',$1, true, 'FR7612345678901234567890123') returning id", [hash(TA)]))[0].id;
  B = (await q("insert into cleaners(full_name, email, siret, departments, status, token_hash) values ('Omar','omar@x.test','12345678900012','{95}','actif',$1) returning id", [hash(TB)]))[0].id;
});

describe("0104 — comptes", () => {
  it("une conciergerie s'inscrit seule ; le lien fonctionne ; le nom pris et l'e-mail connu sont refusés ou reconnus", async () => {
    const p = JSON.stringify({ kind: "conciergerie", name: "Nouvelle Conciergerie", email: "Nouvelle@Exemple.test", postal_code: "95300", siret: "12345678900011", contact: "Sam" });
    expect((await q("select automation_partner_register($1,$2::jsonb,$3) r", [secret, p, hash(P3)]))[0].r).toBe("ok");
    expect((await q("select automation_partner_register($1,$2::jsonb,$3) r", [secret, p, hash("e".repeat(64))]))[0].r).toBe("deja");
    const prof = (await q("select partner_profile($1) p", [P3]))[0].p;
    expect(prof).toMatchObject({ kind: "conciergerie", name: "Nouvelle Conciergerie", display_name: "Nouvelle Conciergerie", primary: "#1d6fe0" });
    await fails("select automation_partner_register($1,$2::jsonb,$3)", [secret, JSON.stringify({ kind: "conciergerie", name: "nouvelle conciergerie", email: "autre@exemple.test", postal_code: "95300", siret: "12345678900011" }), hash("1".repeat(64))], /porte déjà ce nom/);
    await fails("select automation_partner_register($1,$2::jsonb,$3)", [secret, JSON.stringify({ kind: "conciergerie", name: "Sans Siret", email: "s@exemple.test", postal_code: "95300" }), hash("2".repeat(64))], /SIRET/);
    await fails("select automation_partner_register($1,$2::jsonb,$3)", ["mauvais", p, hash("3".repeat(64))], /ACCES_REFUSE/);
  });
  it("un propriétaire s'inscrit sans SIRET, avec un autre type d'espace ; il ne peut pas régler la marque", async () => {
    const T = "9".repeat(64);
    await q("select automation_partner_register($1,$2::jsonb,$3)", [secret, JSON.stringify({ kind: "proprietaire", name: "Mme Durand", email: "durand@exemple.test", postal_code: "75016" }), hash(T)]);
    expect((await q("select partner_profile($1) p", [T]))[0].p.kind).toBe("proprietaire");
    await fails("select partner_set_brand($1,$2::jsonb)", [T, "{}"], /réservée aux conciergeries/);
    expect((await q("select jsonb_path_exists(login_roles('durand@exemple.test'), '$[*] ? (@.kind == \"partenaire\")') ok"))[0].ok).toBe(true);
  });
});

describe("0104 — marque", () => {
  it("couleurs et logo contrôlés ; le logo est rendu en data URL sans retour à la ligne", async () => {
    await fails("select partner_set_brand($1,$2::jsonb)", [P1, JSON.stringify({ primary_color: "rouge" })], /couleur invalide/);
    await fails("select partner_set_brand($1,$2::jsonb)", [P1, JSON.stringify({ logo_b64: "AAAA", logo_type: "image/svg+xml" })], /PNG, JPEG ou WebP/);
    await fails("select partner_set_brand($1,$2::jsonb)", [P1, JSON.stringify({ logo_b64: Buffer.alloc(300001).toString("base64"), logo_type: "image/png" })], /trop lourd/);
    await q("select partner_set_brand($1,$2::jsonb)", [P1, JSON.stringify({ display_name: "Maison Un", primary_color: "#AA3300", logo_b64: Buffer.alloc(200, 7).toString("base64"), logo_type: "image/png" })]);
    const p = (await q("select partner_profile($1) p", [P1]))[0].p;
    expect(p).toMatchObject({ display_name: "Maison Un", primary: "#aa3300" });
    expect(p.logo.startsWith("data:image/png;base64,")).toBe(true);
    expect(p.logo).not.toMatch(/\n/);
    await q("select partner_set_brand($1,$2::jsonb)", [P1, JSON.stringify({ display_name: "Maison Un", remove_logo: true })]);
    expect((await q("select partner_profile($1) p", [P1]))[0].p.logo).toBeNull();
    expect((await q("select partner_profile($1) p", [P2]))[0].p.primary).toBe("#1d6fe0");
  });
});

describe("0104 — nettoyeurs", () => {
  beforeAll(async () => {
    const job = (cleaner: string | null, date: string, status: string, client = c1, extra = "") => q(`insert into cleaning_jobs(client_id, title, job_date, window_start, window_end, price_ht, cleaner_amount, platform_amount, status, cleaner_id${extra ? ", " + extra.split("=")[0] : ""}) values ($1,'Ménage',$2,'10:00','12:00',55,40,15,$3,$4${extra ? ", " + extra.split("=")[1] : ""})`, [client, date, status, cleaner]);
    await job(A, iso(0), "acceptee");
    await job(A, iso(-5), "validee");
    await job(B, iso(-3), "validee");
    await job(B, iso(2), "acceptee", c2);
  });
  it("liste les nettoyeurs de CE client, sans donnée sensible ni donnée d'un autre client", async () => {
    const list = (await q("select partner_cleaners($1) l", [P1]))[0].l as any[];
    expect(list.map((c) => c.name).sort()).toEqual(["Léa M.", "Omar"]);
    const lea = list.find((c) => c.name === "Léa M.");
    expect(lea).toMatchObject({ state: "a_venir", jobs_done: 1, favorite: false, blocked: false });
    expect(list.find((c) => c.name === "Omar").upcoming).toBe(0); // son ménage à venir est chez un autre client
    const raw = JSON.stringify(list);
    for (const forbidden of ["iban", "siret", "email", "phone", "cleaner_amount", "platform_amount", "12345678900011", "FR76"]) expect(raw.toLowerCase()).not.toContain(forbidden.toLowerCase());
    const other = (await q("select partner_cleaners($1) l", [P2]))[0].l as any[];
    expect(other.map((c) => c.name)).toEqual(["Omar"]);
  });
  it("l'état passe en route puis sur place", async () => {
    await q("update cleaning_jobs set trip_started_at = now() where cleaner_id = $1 and job_date = $2", [A, iso(0)]);
    expect((await q("select partner_cleaners($1) l", [P1]))[0].l.find((c: any) => c.name === "Léa M.").state).toBe("en_route");
    await q("update cleaning_jobs set arrived_at = now() where cleaner_id = $1 and job_date = $2", [A, iso(0)]);
    expect((await q("select partner_cleaners($1) l", [P1]))[0].l.find((c: any) => c.name === "Léa M.").state).toBe("sur_place");
  });
  it("favori et blocage : seulement pour un nettoyeur déjà venu ; bloquer retire le favori ; le blocage empêche la distribution", async () => {
    await fails("select partner_set_cleaner_pref($1,$2,'favorite',true)", [P2, A], /pas encore travaillé/);
    await q("select partner_set_cleaner_pref($1,$2,'favorite',true)", [P1, A]);
    expect((await q("select partner_cleaners($1) l", [P1]))[0].l.find((c: any) => c.name === "Léa M.").favorite).toBe(true);
    await q("select partner_set_cleaner_pref($1,$2,'block',true)", [P1, A]);
    const lea = (await q("select partner_cleaners($1) l", [P1]))[0].l.find((c: any) => c.name === "Léa M.");
    expect(lea).toMatchObject({ blocked: true, favorite: false });
    const open = (await q(`insert into cleaning_jobs(client_id, title, job_date, window_start, window_end, price_ht, cleaner_amount, platform_amount, status, postal_code) values ($1,'Ménage',$2,'14:00','16:00',55,40,15,'ouverte','95300') returning id`, [c1, iso(4)]))[0].id;
    expect((await q("select dispatch_eligible(c, j) e from cleaners c, cleaning_jobs j where c.id = $1 and j.id = $2", [A, open]))[0].e).toBe(false);
    await q("select partner_set_cleaner_pref($1,$2,'block',false)", [P1, A]);
    expect((await q("select dispatch_eligible(c, j) e from cleaners c, cleaning_jobs j where c.id = $1 and j.id = $2", [A, open]))[0].e).toBe(true);
  });
});

describe("0104 — calendriers", () => {
  it("calendriers ajoutés : plafond, doublon, et un autre client ne peut pas les toucher", async () => {
    const id = (await q("select partner_add_calendar($1,$2,'abritel','https://www.abritel.fr/icalendar/x.ics') id", [P1, l1]))[0].id;
    await fails("select partner_add_calendar($1,$2,'abritel','https://www.abritel.fr/icalendar/x.ics')", [P1, l1], /déjà relié/);
    await fails("select partner_add_calendar($1,$2,'booking','https://ical.booking.com/v1/export?t=1')", [P2, l1], /pas le vôtre/);
    await fails("select partner_remove_calendar($1,$2)", [P2, id], /pas le vôtre/);
    const cal = (await q("select partner_calendars($1,$2) c", [P1, l1]))[0].c;
    expect(cal.extras).toHaveLength(1);
    expect(cal.extras[0].host).toBe("www.abritel.fr");
    expect(JSON.stringify(cal)).not.toContain("x.ics");
  });
  it("le lien d'export contient les AUTRES sources et les blocages, jamais la plateforme cible ni le motif", async () => {
    const cal = (await q("select id from concierge_calendars where listing_id = $1", [l1]))[0].id;
    await q("insert into concierge_stays(listing_id, uid, check_in, check_out, summary) values ($1,'abnb-1',$2,$3,'Reserved')", [l1, iso(10), iso(13)]);
    await q("insert into concierge_stays(listing_id, uid, check_in, check_out, summary) values ($1,$2,$3,$4,'Reserved')", [l1, `x${cal}:vr-1`, iso(20), iso(22)]);
    await q("select partner_add_block($1,$2,$3,$4,'Séjour du propriétaire')", [P1, l1, iso(30), iso(35)]);
    const tAirbnb = (await q("select partner_feed_link($1,$2,'airbnb') t", [P1, l1]))[0].t;
    expect(tAirbnb).toMatch(/^[0-9a-f]{64}$/);
    expect((await q("select partner_feed_link($1,$2,'airbnb') t", [P1, l1]))[0].t).toBe(tAirbnb);
    const ev = (await q("select concierge_feed_events($1) e", [tAirbnb]))[0].e.events as any[];
    expect(ev.map((e) => e.start).sort()).toEqual([iso(20), iso(30)].sort()); // pas la réservation Airbnb elle-même
    expect(JSON.stringify(ev)).not.toContain("propriétaire");
    const tAbritel = (await q("select partner_feed_link($1,$2,'abritel') t", [P1, l1]))[0].t;
    expect((await q("select concierge_feed_events($1) e", [tAbritel]))[0].e.events.map((e: any) => e.start).sort()).toEqual([iso(10), iso(30)].sort());
    const regen = (await q("select partner_feed_link($1,$2,'airbnb',true) t", [P1, l1]))[0].t;
    expect(regen).not.toBe(tAirbnb);
    await fails("select concierge_feed_events($1)", [tAirbnb], /invalide ou remplacé/);
    await fails("select concierge_feed_events('abc')", [], /ACCES_REFUSE/);
  });
  it("blocage : dates contrôlées, chevauchement signalé, suppression réservée au propriétaire du logement", async () => {
    await fails("select partner_add_block($1,$2,$3,$4,null)", [P1, l1, iso(5), iso(5)], /dates invalides/);
    await fails("select partner_add_block($1,$2,$3,$4,null)", [P2, l1, iso(5), iso(6)], /pas le vôtre/);
    const r = (await q("select partner_add_block($1,$2,$3,$4,null) r", [P1, l1, iso(11), iso(12)]))[0].r;
    expect(r.overlaps_stays).toBe(1);
    await fails("select partner_remove_block($1,$2)", [P2, r.id], /pas le vôtre/);
    await q("select partner_remove_block($1,$2)", [P1, r.id]);
  });
  it("doubles réservations : sources différentes qui se chevauchent seulement en partie", async () => {
    const cal = (await q("select id from concierge_calendars where listing_id = $1", [l1]))[0].id;
    await q("insert into concierge_stays(listing_id, uid, check_in, check_out, summary) values ($1,$2,$3,$4,'Reserved')", [l1, `x${cal}:echo`, iso(10), iso(13)]); // écho exact : ignoré
    expect((await q("select partner_conflicts($1) c", [P1]))[0].c).toHaveLength(0);
    await q("insert into concierge_stays(listing_id, uid, check_in, check_out, summary) values ($1,$2,$3,$4,'Reserved')", [l1, `x${cal}:chev`, iso(12), iso(15)]);
    const c = (await q("select partner_conflicts($1) c", [P1]))[0].c as any[];
    expect(c.length).toBeGreaterThan(0);
    expect(c[0].listing).toBe("Studio Un");
    expect((await q("select partner_conflicts($1) c", [P2]))[0].c).toHaveLength(0);
  });
  it("retirer un calendrier annule ses réservations à venir", async () => {
    const cal = (await q("select id from concierge_calendars where listing_id = $1", [l1]))[0].id;
    await q("select partner_remove_calendar($1,$2)", [P1, cal]);
    expect((await q("select count(*)::int n from concierge_stays where listing_id = $1 and uid like 'x%' and not cancelled", [l1]))[0].n).toBe(0);
    expect((await q("select count(*)::int n from concierge_stays where listing_id = $1 and uid = 'abnb-1' and not cancelled", [l1]))[0].n).toBe(1);
  });
});

describe("0105 — planning du tableau de bord", () => {
  it("arrivées/départs, blocages, ménages, alertes et chiffres du mois ; rien d'un autre client ni de sensible", async () => {
    const l = (await q("insert into concierge_listings(name, client_id, cleaning_price_ht, platform) values ('Studio Plan', $1, 55, 'airbnb') returning id", [c1]))[0].id;
    await q("insert into concierge_stays(listing_id, uid, check_in, check_out, summary) values ($1,'p1',$2,$3,'R'), ($1,'p2',$3,$4,'R')", [l, iso(1), iso(4), iso(7)]); // départ et arrivée le même jour (serré)
    await q("insert into concierge_blocks(listing_id, start_date, end_date) values ($1,$2,$3)", [l, iso(10), iso(12)]);
    await q("insert into cleaning_jobs(client_id, listing_id, title, job_date, window_start, window_end, price_ht, cleaner_amount, platform_amount, status, postal_code) values ($1,$2,'Ménage',$3,'10:00','12:00',55,40,15,'ouverte','95300')", [c1, l, iso(2)]);
    const p = (await q("select partner_planning($1, 30) p", [P1]))[0].p;
    expect(p.listings.map((x: any) => x.name)).toContain("Studio Plan");
    expect(p.stays.filter((x: any) => x.l === l)).toHaveLength(2);
    expect(p.blocks.filter((x: any) => x.l === l)).toHaveLength(1);
    expect(p.alerts.unassigned.some((x: any) => x.listing === "Studio Plan")).toBe(true);
    expect(p.alerts.tight.some((x: any) => x.listing === "Studio Plan" && x.date === iso(4))).toBe(true);
    expect(p.kpi.occupancy_pct).toBeGreaterThan(0);
    const raw = JSON.stringify(p);
    for (const forbidden of ["cleaner_amount", "platform_amount", "iban", "siret", "email", "phone"]) expect(raw.toLowerCase()).not.toContain(forbidden);
    const other = (await q("select partner_planning($1, 30) p", [P2]))[0].p;
    expect(JSON.stringify(other)).not.toContain("Studio Plan");
    await fails("select partner_planning($1, 30)", ["8".repeat(64)], /ACCES_REFUSE/);
  });
});
