import { describe, expect, it } from "vitest";
import { PROFILE_LINKS, SECTIONS_NAV, activeTab, allPages, sectionOfPath, visibleTabs } from "../src/lib/nav-sections";

// Les 24 entrées de l'ancien menu (et leurs sous-liens) : aucune ne doit disparaître.
const OLD_MENU = ["/", "/actions", "/clients", "/demandes", "/devis", "/contrats", "/activites", "/veille/territoire", "/veille", "/croissance", "/croissance/aides",
  "/missions", "/planning", "/sites", "/conciergerie", "/nettoyeurs", "/equipe", "/recrutement", "/comptabilite", "/analyses", "/factures", "/facturation-auto", "/paiements",
  "/fournisseurs", "/catalogue", "/parametres", "/journal", "/compte"];

describe("navigation en 8 rubriques", () => {
  it("le menu a 8 entrées", () => { expect(SECTIONS_NAV.map((s) => s.label)).toEqual(["Accueil", "Clients", "Prospection", "Devis & contrats", "Terrain & équipe", "Argent", "Croissance", "Messages"]); });
  it("toutes les pages de l'ancien menu restent atteignables (onglet ou menu du profil)", () => {
    const known = new Set(allPages().map((p) => p.href));
    for (const h of OLD_MENU) expect(known.has(h), h).toBe(true);
  });
  it("Paramètres, Journal, Mon compte, JARVIS et Alertes sont dans le menu du profil", () => {
    expect(PROFILE_LINKS.map((p) => p.href)).toEqual(["/parametres", "/journal", "/compte", "/jarvis", "/jarvis/alertes"]);
  });
  it("l'onglet le plus précis l'emporte", () => {
    const croissance = SECTIONS_NAV.find((s) => s.key === "croissance")!.tabs;
    expect(activeTab("/veille/abc", croissance)?.label).toBe("Veille concurrentielle");
    expect(activeTab("/croissance/aides", croissance)?.label).toBe("Aides publiques");
    expect(activeTab("/croissance", croissance)?.label).toBe("Croissance");
    expect(sectionOfPath("/veille/territoire")?.key).toBe("prospection");
  });
  it("les pages de détail restent dans leur rubrique", () => {
    expect(sectionOfPath("/clients/abc")?.key).toBe("clients");
    expect(sectionOfPath("/devis/abc")?.key).toBe("devis");
    expect(sectionOfPath("/missions/a-verifier")?.key).toBe("terrain");
    expect(sectionOfPath("/calendrier")?.key).toBe("terrain");
    expect(sectionOfPath("/factures/new")?.key).toBe("argent");
    expect(sectionOfPath("/activites")?.key).toBe("argent");
    expect(sectionOfPath("/conciergerie/veille/abc")?.key).toBe("terrain");
    expect(sectionOfPath("/sites/abc")?.key).toBe("prospection");
    expect(sectionOfPath("/actions")?.key).toBe("accueil");
    expect(sectionOfPath("/parametres")).toBeNull();
  });
  it("un onglet groupé reste visible si une seule de ses pages est ouverte", () => {
    const terrain = SECTIONS_NAV.find((s) => s.key === "terrain")!.tabs;
    expect(visibleTabs(terrain, (h) => h === "/missions").map((t) => [t.label, t.href])).toEqual([["Planning", "/missions"]]);
  });
});
