import { describe, expect, it } from "vitest";
import { bucketOf, callbackFor, cityKey, localInputToUtc, nextWorkday, parisToUtc } from "@/lib/prospection";

describe("prospection", () => {
  it("convertit l'heure de Paris en UTC (hiver et été)", () => {
    expect(parisToUtc("2026-12-09", "10:30")).toBe("2026-12-09T09:30:00.000Z");
    expect(parisToUtc("2026-07-09", "10:30")).toBe("2026-07-09T08:30:00.000Z");
    expect(localInputToUtc("2026-12-09T10:30")).toBe("2026-12-09T09:30:00.000Z");
    expect(localInputToUtc("n'importe quoi")).toBeNull();
  });
  it("saute le week-end pour les rappels", () => {
    expect(nextWorkday("2026-12-04")).toBe("2026-12-07"); // vendredi → lundi
    expect(nextWorkday("2026-12-01")).toBe("2026-12-02");
  });
  it("propose un rappel adapté au résultat", () => {
    expect(callbackFor("pas_de_reponse", "auto", null, "2026-12-01")).toBe("2026-12-02T09:00:00.000Z");
    expect(callbackFor("interesse", "auto", null, "2026-12-01")).toBe("2026-12-04T09:00:00.000Z");
    expect(callbackFor("pas_interesse", "auto", null, "2026-12-01")).toBeNull();
    expect(callbackFor("a_rappeler", "auto", null, "2026-12-01")).toBeNull();
    expect(callbackFor("pas_de_reponse", "aucun", null, "2026-12-01")).toBeNull();
    expect(callbackFor("a_rappeler", "perso", "2026-12-10T14:00", "2026-12-01")).toBe("2026-12-10T13:00:00.000Z");
  });
  it("classe les fiches", () => {
    const now = new Date("2026-12-01T10:00:00Z");
    const base = { id: "x", last_call_outcome: null, call_count: 0, next_call_at: null, appointment_at: null };
    expect(bucketOf(base, now)).toBe("jamais");
    expect(bucketOf({ ...base, call_count: 2, last_call_outcome: "pas_de_reponse", next_call_at: "2026-11-30T09:00:00Z" }, now)).toBe("retard");
    expect(bucketOf({ ...base, call_count: 1, next_call_at: "2026-12-01T15:00:00Z" }, now)).toBe("aujourdhui");
    expect(bucketOf({ ...base, call_count: 1, next_call_at: "2026-12-03T09:00:00Z" }, now)).toBe("avenir");
    expect(bucketOf({ ...base, appointment_at: "2026-12-09T09:30:00Z" }, now)).toBe("rdv");
    expect(bucketOf({ ...base, last_call_outcome: "faux_numero" }, now)).toBe("ferme");
  });
  it("regroupe les villes quelle que soit la casse", () => { expect(cityKey(" Cergy ")).toBe(cityKey("CERGY")); });
});
