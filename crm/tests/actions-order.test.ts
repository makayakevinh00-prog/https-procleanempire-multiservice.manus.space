import { describe, it, expect } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { sortActions, kindOf, type Sortable } from "@/lib/actions-order";

type T = Sortable & { key: string };
const a = (key: string, o: Partial<T>): T => ({ key, tone: "orange", ...o });

describe("tri des actions à faire", () => {
  it("couleur d'abord : urgent, à traiter, information", () => {
    const r = sortActions([a("i", { tone: "blue" }), a("o", { tone: "orange" }), a("r", { tone: "red" })]);
    expect(r.map((x) => x.key)).toEqual(["r", "o", "i"]);
  });

  it("dans une couleur, les retards de paiement passent avant les éléments précis puis les compteurs", () => {
    const r = sortActions([
      a("compteur", { count: 3 }),
      a("brouillon", { kind: "item", amount: 5000 }),
      a("retard21", { kind: "late_payment", days: 21, amount: 360 })
    ]);
    expect(r.map((x) => x.key)).toEqual(["retard21", "brouillon", "compteur"]);
  });

  it("entre retards : le plus ancien d'abord, puis le plus gros montant", () => {
    const r = sortActions([
      a("20j-petit", { kind: "late_payment", days: 20, amount: 36 }),
      a("20j-gros", { kind: "late_payment", days: 20, amount: 1952 }),
      a("40j", { kind: "late_payment", days: 40, amount: 10 })
    ]);
    expect(r.map((x) => x.key)).toEqual(["40j", "20j-gros", "20j-petit"]);
  });

  it("tri stable et sans effet de bord sur le tableau d'origine", () => {
    const src = [a("x", { count: 1 }), a("y", { count: 1 })];
    const r = sortActions(src);
    expect(r.map((x) => x.key)).toEqual(["x", "y"]);
    expect(r).not.toBe(src);
  });

  it("un élément sans compteur est un élément précis", () => {
    expect(kindOf({ tone: "red" })).toBe("item");
    expect(kindOf({ tone: "red", count: 2 })).toBe("count");
  });
});

// Garde-fous de la migration 0101 (sans base de données) : les liens générés mènent à de vraies pages, le cron appelle la fermeture
// avec la clé de service, et la migration porte bien les quatre corrections.
const root = path.join(__dirname, "..");
const migration = readFileSync(path.join(root, "supabase/migrations/0101_taches_pertinentes.sql"), "utf8");

describe("migration 0101 : cohérence avec le code", () => {
  it("les liens générés (/factures/<id>, /devis/<id>, /clients/<id>) existent comme pages du CRM", () => {
    const hrefs = [...migration.matchAll(/'(\/[a-z]+\/)'/g)].map((m) => m[1]);
    expect([...new Set(hrefs)].sort()).toEqual(["/clients/", "/devis/", "/factures/"]);
    for (const h of hrefs) expect(existsSync(path.join(root, "src/app/(app)", h.replaceAll("/", ""), "[id]/page.tsx"))).toBe(true);
  });

  it("le cron quotidien appelle jarvis_close_resolved_tasks avec la clé de service (pas de session : auth.uid() nul, donc pas d'ACCES_REFUSE)", () => {
    const cron = readFileSync(path.join(root, "src/app/api/cron/daily/route.ts"), "utf8");
    expect(cron).toMatch(/SUPABASE_SERVICE_ROLE_KEY/);
    expect(cron).toMatch(/createAdmin\(\)\.rpc\("jarvis_close_resolved_tasks"\)/);
    expect(migration).toMatch(/if auth\.uid\(\) is not null and not is_owner\(\) then raise exception 'ACCES_REFUSE'/);
  });

  it("correction 1 : la date dans la clé ne vise que les informations, l'alerte vit 30 jours", () => {
    expect(migration).toMatch(/if is_info and not is_action and coalesce\(new\.dedupe_key, ''\) ~\* '\^\(alerte\|affectation/);
    expect(migration).toMatch(/if is_alert then exp := now\(\) \+ interval '30 days'/);
    expect(migration).not.toMatch(/'\(alerte\|surveill\|point dans\|pour information\)'\) then\s+exp := now\(\) \+ interval '14 days'/);
  });

  it("correction 2 : le rattachement exige un seul numéro (recherche, rattrapage et fermeture)", () => {
    expect(migration).toMatch(/if jarvis_count_cited_numbers\(p_text\) <> 1 then return/);
    expect(migration).toMatch(/cross join lateral \(select jarvis_count_cited_numbers/);
    expect((migration.match(/not a\.amb and/g) ?? []).length).toBeGreaterThanOrEqual(6);
  });

  it("correction 3 : un doublon ignoré est tracé, jamais silencieux", () => {
    expect((migration.match(/perform jarvis_log_task_skipped\(/g) ?? []).length).toBe(2);
    expect(migration).toMatch(/'tache\.doublon_ignore'/);
    expect(readFileSync(path.join(root, "supabase/migrations/0101_down.sql"), "utf8")).toMatch(/drop function if exists jarvis_log_task_skipped/);
  });
});
