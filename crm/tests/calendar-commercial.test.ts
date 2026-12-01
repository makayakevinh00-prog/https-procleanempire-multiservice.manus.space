import { describe, it, expect, beforeAll } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import path from "node:path";
import { buildCalendar, type CommercialFeedEvent } from "../src/lib/ical";

const read = (p: string) => readFileSync(path.join(__dirname, "..", p), "utf8");
let db: PGlite;
const q = async <T = any>(sql: string, params: any[] = []) => (await db.query<T>(sql, params)).rows;
const TOKEN = "d".repeat(64);
const hash = (t: string) => createHash("sha256").update(t).digest("hex");
const inDays = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString();

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`create schema auth; create function auth.uid() returns uuid language sql as $$ select null::uuid $$; create function auth.jwt() returns jsonb language sql as $$ select '{}'::jsonb $$; create role authenticated; create role anon;`);
  for (const f of ["0001_schema", "0002_automation", "0003_automation_reminders", "0004_reliability", "0005_draft_clients", "0006_sites_staff_missions", "0007_process_links", "0008_agent_mobile", "0013_prospects_pipeline", "0023_calendar_feed", "0098_prospection", "0099_calendar_feed_commercial"]) await db.exec(read(`supabase/migrations/${f}.sql`));
  await q("insert into calendar_feed(id, token_hash) values (1,$1)", [hash(TOKEN)]);
  await q("insert into clients(name, status, phone, appointment_at, appointment_place) values ('Prospect RDV','prospect','0600000001',$1,'12 rue de Paris')", [inDays(3)]);
  await q("insert into clients(name, status, phone, next_call_at, next_call_note) values ('Client Rappel','actif','0600000002',$1,'Parler du contrat')", [inDays(1)]);
  await q("insert into clients(name, status, is_reserved, phone, appointment_at, appointment_place) values ('Contact Secret','actif',true,'0600000003',$1,'Adresse secrète')", [inDays(2)]);
  await q("insert into clients(name, status, next_call_at, last_call_outcome) values ('Pas intéressé','prospect',$1,'pas_interesse')", [inDays(1)]);
  await q("insert into clients(name, status, appointment_at) values ('Archivé','inactif',$1)", [inDays(1)]);
});

describe("flux RDV et rappels", () => {
  it("refuse un lien inconnu", async () => {
    await expect(db.query("select calendar_feed_commercial($1)", ["x".repeat(64)])).rejects.toThrow(/ACCES_REFUSE/);
  });
  it("renvoie RDV et rappels des prospects ET des clients, sans les fermés ni archivés", async () => {
    const ev = (await q("select calendar_feed_commercial($1) as e", [TOKEN]))[0].e as any[];
    const names = ev.map((e) => e.client);
    expect(names).toContain("Prospect RDV");
    expect(names).toContain("Client Rappel");
    expect(names).not.toContain("Pas intéressé");
    expect(names).not.toContain("Archivé");
  });
  it("masque le contact réservé", async () => {
    const ev = (await q("select calendar_feed_commercial($1) as e", [TOKEN]))[0].e as any[];
    const raw = JSON.stringify(ev.filter((e) => e.client === null));
    expect(ev.some((e) => e.client === null)).toBe(true);
    expect(raw).not.toMatch(/Secret|0600000003|Adresse secrète/);
  });
  it("génère des événements iCal avec alerte, sans prix", async () => {
    const ev = (await q("select calendar_feed_commercial($1) as e", [TOKEN]))[0].e as CommercialFeedEvent[];
    const ics = buildCalendar([], ev);
    expect(ics).toContain("SUMMARY:RDV — Prospect RDV");
    expect(ics).toContain("SUMMARY:Rappeler — Client Rappel");
    expect(ics).toContain("LOCATION:12 rue de Paris");
    expect(ics).toContain("BEGIN:VALARM");
    expect(ics).not.toMatch(/Adresse secrète|€|prix/i);
    expect(ics).toMatch(/UID:rdv-[0-9a-f-]+@procleanempire/);
  });
});
