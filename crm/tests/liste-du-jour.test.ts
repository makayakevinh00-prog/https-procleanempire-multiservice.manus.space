import { describe, expect, it } from "vitest";
import { dayList } from "@/lib/prospection";
import { verdict, type Criterion } from "@/lib/croissance";

const now = new Date("2026-12-29T09:00:00Z");
const p = (id: string, o: Record<string, unknown> = {}) => ({ id, phone: "0600000000", last_call_outcome: null, call_count: 1, next_call_at: null, appointment_at: null, ...o }) as any;

describe("liste d'appels du jour", () => {
  const rows = [
    p("jamais", { call_count: 0 }),
    p("vieux", { next_call_at: "2026-12-02T09:00:00Z" }),
    p("recent", { next_call_at: "2026-12-28T09:00:00Z" }),
    p("jour", { next_call_at: "2026-12-29T13:00:00Z" }),
    p("chaud", { next_call_at: "2026-12-10T09:00:00Z", last_call_outcome: "interesse" }),
    p("sansnumero", { call_count: 0, phone: null }),
    p("ferme", { last_call_outcome: "pas_interesse", next_call_at: "2026-12-28T09:00:00Z" }),
    p("plustard", { next_call_at: "2027-01-15T09:00:00Z" })
  ];
  it("met les intéressés puis le jour, les retards récents et les nouveaux", () => {
    expect(dayList(rows, now).map((r) => r.id)).toEqual(["chaud", "jour", "recent", "vieux", "jamais"]);
  });
  it("respecte le nombre demandé, y compris zéro", () => {
    expect(dayList(rows, now, 2)).toHaveLength(2);
    expect(dayList(rows, now, -3)).toEqual([]);
  });
});

describe("croissance : « prêt »", () => {
  const ok: Criterion = { label: "a", value: 5, threshold: 3, op: ">=", fmt: "n" };
  it("n'est pas annoncé tant qu'un palier manque", () => {
    expect(verdict([ok, { ...ok, threshold: null }])).toBe("a_definir");
    expect(verdict([ok, ok])).toBe("pret");
  });
});
