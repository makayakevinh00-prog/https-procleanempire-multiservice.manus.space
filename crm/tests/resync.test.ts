import { describe, it, expect } from "vitest";
import { planResync, RETIRED_MARK, type ResyncVisit } from "@/lib/domain/resync";
import { contractVisits, type ScheduleContract } from "@/lib/domain/schedule";

// 2026-12-29 est un mardi. Jours ISO : 1 = lundi, 2 = mardi.
const today = "2026-12-29";
const base: ScheduleContract = {
  id: "k", client_id: "c", label: "Ménage", billing_mode: "passage", per_visit_amount_ht: 60, status: "actif",
  start_date: "2026-12-01", end_date: "2027-01-31", weekdays: [1], start_time: "09:00", hours_per_visit: 2, site_address: null,
};
const visit = (day: string, o: Partial<ResyncVisit> = {}): ResyncVisit => ({
  id: day, source_key: `contract:k:${day}`, scheduled_date: day, start_time: "09:00:00", duration_hours: 2, billable: true,
  unit_price_ht: 60, staff_id: null, assignee: null, stage: "planifiee", status: "planifie", invoice_id: null, notes: null, ...o,
});
const mondays = ["2027-01-04", "2027-01-11", "2027-01-18", "2027-01-25"];
const all = () => mondays.map((d) => visit(d));
const ids = (l: { id: string }[]) => l.map((x) => x.id);

describe("resynchronisation d'un contrat", () => {
  it("rien à faire quand le planning correspond", () => {
    expect(planResync(base, all(), today)).toEqual({ cancel: [], update: [], revive: [], add: [] });
  });
  it("résiliation : les passages après la date de fin sont annulés", () => {
    const p = planResync({ ...base, status: "resilie", end_date: "2027-01-11" }, all(), today);
    expect(ids(p.cancel)).toEqual(["2027-01-18", "2027-01-25"]);
    expect(p.add).toEqual([]);
  });
  it("changement de jour : les lundis sont annulés et les mardis ajoutés", () => {
    const p = planResync({ ...base, weekdays: [2] }, all(), today);
    expect(ids(p.cancel)).toEqual(mondays);
    expect(p.add.map((v) => v.scheduled_date)).toEqual(["2027-01-05", "2027-01-12", "2027-01-19", "2027-01-26"]);
  });
  it("le dernier passage d'avant la fin est retiré même si le nouveau jour tombe plus tôt", () => {
    const p = planResync({ ...base, weekdays: [4], end_date: "2027-01-25" }, all(), today);
    expect(ids(p.cancel)).toEqual(mondays);
  });
  it("ne touche ni au passé, ni à aujourd'hui, ni à une mission faite, commencée, facturée ou saisie à la main", () => {
    const p = planResync({ ...base, status: "resilie", end_date: "2026-12-01" }, [
      visit("2026-12-28"), visit(today),
      visit("2027-01-04", { stage: "en_cours" }), visit("2027-01-11", { status: "realise", stage: "terminee" }),
      visit("2027-01-18", { invoice_id: "f" }), visit("2027-01-25", { source_key: null }),
    ], today);
    expect(p.cancel).toEqual([]);
  });
  it("un passage déplacé à la main n'est pas annulé pour un changement de jour", () => {
    const moved = visit("2027-01-04", { scheduled_date: "2027-01-07", start_time: "14:00:00" });
    const p = planResync({ ...base, weekdays: [2] }, [moved], today);
    expect(p.cancel).toEqual([]);
    expect(p.update).toEqual([]);
  });
  it("changement d'heure, de durée et de prix : répercuté", () => {
    const p = planResync({ ...base, start_time: "10:00", hours_per_visit: 3, per_visit_amount_ht: 75 }, [visit("2027-01-04")], today);
    expect(p.update).toEqual([{ id: "2027-01-04", date: "2027-01-04", patch: { start_time: "10:00", duration_hours: 3, unit_price_ht: 75 } }]);
  });
  it("passage au forfait mensuel : les passages ne sont plus facturables", () => {
    const p = planResync({ ...base, billing_mode: "mensuel" }, [visit("2027-01-04")], today);
    expect(p.update[0]!.patch).toEqual({ billable: false, unit_price_ht: null });
  });
  it("nouvel intervenant : repris sur les passages, sans retirer un nettoyeur extérieur", () => {
    const k = { ...base, staff_id: "s2" };
    const p = planResync(k, [visit("2027-01-04", { staff_id: "s1", assignee: "A" }), visit("2027-01-11"), visit("2027-01-18", { assignee: "Nettoyeur" })], today);
    expect(p.update.map((u) => [u.id, u.patch])).toEqual([["2027-01-04", { staff_id: "s2" }], ["2027-01-11", { staff_id: "s2" }]]);
  });
  it("un passage retiré par le contrat revient si le jour revient ; une annulation faite à la main reste", () => {
    const p = planResync(base, [
      visit("2027-01-04", { status: "annule", stage: "annulee", notes: RETIRED_MARK }),
      visit("2027-01-11", { status: "annule", stage: "annulee" }),
      visit("2027-01-18"), visit("2027-01-25"),
    ], today);
    expect(ids(p.revive)).toEqual(["2027-01-04"]);
    expect(p.add).toEqual([]);
  });
});

describe("passage un sur deux", () => {
  it("0,5 passage par semaine avec un jour : une semaine sur deux depuis le début", () => {
    const v = contractVisits([{ ...base, visits_per_week: 0.5, start_date: "2027-01-04" }], "2027-01");
    expect(v.map((x) => x.scheduled_date)).toEqual(["2027-01-04", "2027-01-18"]);
  });
  it("sans fréquence réduite, chaque semaine", () => {
    expect(contractVisits([{ ...base, visits_per_week: 1 }], "2027-01")).toHaveLength(4);
  });
});
