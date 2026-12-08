import { describe, expect, it } from "vitest";
import { fallbackReply } from "@/lib/dior";
import type { AgentMission } from "@/lib/agent";

const mission = {
  id: "1",
  title: "Ménage",
  date: "2026-12-08",
  time: "20:00:00",
  hours: 2,
  stage: "affectee",
  notes: null,
  checklist: [],
  client: "SARB Optique",
  site: null,
  address: "12 rue de la Paix, Pontoise",
  access: null,
  contact_name: null,
  contact_phone: null,
  photos: 0,
  open_issues: 0,
  arrived_at: null,
  departed_at: null,
  arrived_verified: null,
} as AgentMission;

describe("fallbackReply : ce qui va à Kevinh et ce qui reçoit les missions", () => {
  it.each([
    "Je vais être en retard demain",
    "Je peux échanger ma mission de demain ?",
    "Quand est-ce que je suis payé ?",
    "Est-ce que je peux avoir un congé jeudi ?",
    "Je veux annuler mon planning",
  ])("« %s » est transmis à Kevinh", (q) => {
    const r = fallbackReply(q, [mission], null);
    expect(r.escalate).toBe(true);
    expect(r.body).not.toContain("12 rue de la Paix");
  });
  it.each([
    "C'est quelle adresse demain ?",
    "À quelle heure je commence ce soir ?",
    "Où dois-je aller aujourd'hui ?",
  ])("« %s » reçoit les missions", (q) => {
    const r = fallbackReply(q, [mission], null);
    expect(r.escalate).toBe(false);
    expect(r.body).toContain("12 rue de la Paix");
  });
});
