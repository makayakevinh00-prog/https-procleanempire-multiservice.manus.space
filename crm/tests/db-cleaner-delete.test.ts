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
const TA = "a".repeat(64), TB = "b".repeat(64);
let A: string, B: string, client: string;

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`create schema auth; create function auth.uid() returns uuid language sql as $$ select null::uuid $$; create function auth.jwt() returns jsonb language sql as $$ select '{}'::jsonb $$; create role authenticated; create role anon;
    grant usage on schema public to authenticated, anon; alter default privileges in schema public grant all on tables to authenticated, anon; alter default privileges in schema public grant execute on functions to authenticated, anon;`);
  for (const f of readdirSync(path.join(root, "supabase/migrations")).filter((x) => x.endsWith(".sql") && !x.endsWith("_down.sql") && x <= "0038_conciergerie.sql").sort()) await db.exec(read(`supabase/migrations/${f}`));
  await db.exec(read("supabase/seed.sql"));
  for (const f of ["0044_nettoyeurs.sql", "0045_nettoyeurs_suite.sql", "0046_reservations.sql", "0047_nettoyeurs_uber.sql", "0048_nettoyeurs_en_ligne.sql", "0077_photo_nettoyeur.sql", "0101_cleaner_delete_account.sql"]) await db.exec(read(`supabase/migrations/${f}`));
  client = (await q("insert into clients(name) values ('Propriétaire') returning id"))[0].id;
  const mk = async (n: string, e: string, t: string) => (await q("insert into cleaners(full_name,email,phone,siret,iban,departments,status,token_hash,address_line,postal_code,city) values ($1,$2,'0600000000','12345678900011','FR7612345678901234567890123','{95}','actif',$3,'1 rue X','95300','Pontoise') returning id", [n, e, hash(t)]))[0].id as string;
  A = await mk("Léa Test", "lea@exemple.test", TA);
  B = await mk("Karim Test", "karim@exemple.test", TB);
});

describe("0101 — suppression immédiate du compte nettoyeur", () => {
  it("efface les données perso, révoque le lien, libère les ménages à venir, garde les paiements", async () => {
    await q("insert into cleaning_jobs(client_id,title,job_date,price_ht,status,cleaner_id,accepted_at) values ($1,'À venir',current_date + 3,80,'acceptee',$2,now())", [client, A]);
    await q("insert into cleaning_jobs(client_id,title,job_date,price_ht,status,cleaner_id) values ($1,'Autre',current_date + 3,80,'acceptee',$2)", [client, B]);
    await q("insert into cleaning_payouts(cleaner_id,period_start,period_end,amount,jobs,status) values ($1,current_date - 7,current_date,60,1,'paye')", [A]);
    await q("insert into cleaner_favorites(cleaner_id,client_id) values ($1,$2)", [A, client]);
    const r = (await q("select cleaner_delete_account($1) r", [TA]))[0].r;
    expect(r).toMatchObject({ name: "Léa Test", email: "lea@exemple.test" });
    const a = (await q("select * from cleaners where id = $1", [A]))[0];
    expect(a).toMatchObject({ full_name: "Compte supprimé", phone: null, siret: null, iban: null, address_line: null, token_hash: null, status: "suspendu", online: false });
    expect(a.email).not.toContain("lea@");
    expect((await q("select status, cleaner_id from cleaning_jobs where title = 'À venir'"))[0]).toMatchObject({ status: "ouverte", cleaner_id: null });
    expect((await q("select status from cleaning_jobs where title = 'Autre'"))[0].status).toBe("acceptee");
    expect((await q("select count(*)::int n from cleaning_payouts where cleaner_id = $1", [A]))[0].n).toBe(1);
    expect((await q("select count(*)::int n from cleaner_favorites where cleaner_id = $1", [A]))[0].n).toBe(0);
    // L'ancien lien ne marche plus, et celui de l'autre nettoyeur n'a pas bougé.
    await expect(db.query("select cleaner_overview($1)", [TA])).rejects.toThrow(/ACCES_REFUSE/);
    await expect(db.query("select cleaner_delete_account($1)", [TA])).rejects.toThrow(/ACCES_REFUSE/);
    expect((await q("select full_name from cleaners where id = $1", [B]))[0].full_name).toBe("Karim Test");
  });
  it("refuse un lien invalide", async () => {
    await expect(db.query("select cleaner_delete_account($1)", ["x"])).rejects.toThrow(/ACCES_REFUSE/);
  });
});
