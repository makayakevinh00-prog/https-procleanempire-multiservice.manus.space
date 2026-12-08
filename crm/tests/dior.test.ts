import { describe, expect, it } from "vitest";
import {
  DIOR_SIGNATURE,
  conversationTurns,
  fallbackReply,
  finalize,
  missionsBrief,
  parseModel,
  systemPrompt,
  type Msg,
} from "@/lib/dior";
import type { AgentMission } from "@/lib/agent";

const m = (
  id: string,
  from_owner: boolean,
  body: string,
  at = "2026-12-08T13:30:00Z",
): Msg => ({ id, from_owner, body, at });
const mission = (over: Partial<AgentMission> = {}): AgentMission => ({
  id: "1",
  title: "Ménage bureaux",
  date: "2026-12-08",
  time: "20:00:00",
  hours: 2,
  stage: "affectee",
  notes: "Sortir les poubelles",
  checklist: [{ label: "Sols", done: false }],
  client: "SARB Optique",
  site: "Boutique",
  address: "12 rue de la Paix, Pontoise",
  access: "Digicode 1234A",
  contact_name: "Mme Durand",
  contact_phone: "0600000000",
  photos: 0,
  open_issues: 0,
  arrived_at: null,
  departed_at: null,
  arrived_verified: null,
  ...over,
});

describe("conversationTurns", () => {
  it("alterne les rôles, fusionne les messages de suite et finit par l'agent", () => {
    const t = conversationTurns([
      m("1", true, "Bonjour"),
      m("2", false, "Salut"),
      m("3", false, "Quelle adresse ?"),
      m("4", true, "Rue X"),
      m("5", false, "Merci"),
    ]);
    expect(t).toEqual([
      { role: "user", content: "Salut\nQuelle adresse ?" },
      { role: "assistant", content: "Rue X" },
      { role: "user", content: "Merci" },
    ]);
  });
  it("retire les tours de la direction en fin de conversation", () => {
    expect(
      conversationTurns([m("1", false, "Question"), m("2", true, "Réponse")]),
    ).toEqual([{ role: "user", content: "Question" }]);
  });
  it("ne garde que les derniers messages", () => {
    const many = Array.from({ length: 30 }, (_, i) =>
      m(String(i), i % 2 === 1, `msg ${i}`),
    );
    expect(conversationTurns(many.slice(0, 29), 10).length).toBeLessThanOrEqual(
      10,
    );
  });
});

describe("missionsBrief et systemPrompt", () => {
  it("décrit la mission avec l'adresse, l'accès, le statut et les consignes", () => {
    const s = missionsBrief([mission()]);
    expect(s).toContain("12 rue de la Paix");
    expect(s).toContain("Digicode 1234A");
    expect(s).toContain("20:00");
    expect(s).toContain("Planifiée");
    expect(s).toContain("Sortir les poubelles");
  });
  it("dit quand il n'y a aucune mission", () => {
    expect(missionsBrief([])).toMatch(/Aucune mission/);
  });
  it("met le prénom, les règles de prudence et le format de sortie dans la consigne", () => {
    const p = systemPrompt([mission()], {
      name: "Kevinh Makaya",
      company_phone: "0102030405",
    });
    expect(p).toContain("Kevinh");
    expect(p).toMatch(/Ne devine jamais/);
    expect(p).toMatch(/JSON/);
    expect(p).toContain("0102030405");
  });
});

describe("parseModel et finalize", () => {
  it("lit le JSON du modèle", () => {
    expect(
      parseModel('{"reponse":"Bonjour, c\'est noté.","escalade":true}'),
    ).toEqual({ body: "Bonjour, c'est noté.", escalate: true });
  });
  it("accepte du JSON entouré de texte", () => {
    expect(parseModel('Voici : {"reponse":"OK","escalade":false} fin')).toEqual(
      { body: "OK", escalate: false },
    );
  });
  it("prend le texte brut si ce n'est pas du JSON", () => {
    expect(parseModel("Bien reçu")).toEqual({
      body: "Bien reçu",
      escalate: false,
    });
  });
  it("renvoie null pour un texte vide", () => {
    expect(parseModel("   ")).toBeNull();
  });
  it("signe une seule fois et borne la longueur", () => {
    const f = finalize(`Réponse ${DIOR_SIGNATURE}`);
    expect(f.match(/Dior, l'assistant ProClean/g)).toHaveLength(1);
    const long = finalize("a".repeat(5000));
    expect(long.length).toBeLessThanOrEqual(2000);
    expect(long.endsWith(DIOR_SIGNATURE)).toBe(true);
  });
});

describe("fallbackReply (sans IA)", () => {
  it("donne les prochaines missions quand on les demande", () => {
    const r = fallbackReply("C'est quelle adresse demain ?", [mission()], null);
    expect(r.body).toContain("12 rue de la Paix");
    expect(r.escalate).toBe(false);
  });
  it("accuse réception et prévient Kevinh pour toute autre question", () => {
    const r = fallbackReply("Quand est-ce que je suis payé ?", [mission()], {
      company_phone: "0102030405",
    });
    expect(r.body).toContain("Kevinh");
    expect(r.body).toContain("0102030405");
    expect(r.escalate).toBe(true);
  });
  it("répond même sans mission", () => {
    expect(fallbackReply("Bonjour", [], null).body.length).toBeGreaterThan(20);
  });
});
