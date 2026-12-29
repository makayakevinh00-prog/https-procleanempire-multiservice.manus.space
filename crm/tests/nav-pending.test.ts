import { describe, it, expect } from "vitest";
import { cibleNavigation } from "@/lib/nav-pending";

const ici = "https://crm.test/factures?statut=en_retard";
const clic = (href: string, o: Partial<Parameters<typeof cibleNavigation>[0]> = {}) => cibleNavigation({ href, ici, ...o });

describe("réaction immédiate au clic", () => {
  it("annonce la page demandée", () => {
    expect(clic("https://crm.test/clients")).toBe("/clients");
    expect(clic("https://crm.test/factures?statut=paye")).toBe("/factures");
  });
  it("ne fait rien si on ne change pas de page", () => {
    expect(clic(ici)).toBeNull();
    expect(clic(`${ici}#bas`)).toBeNull();
  });
  it("ignore les autres sites, fichiers, nouveaux onglets et clics spéciaux", () => {
    expect(clic("https://ailleurs.test/clients")).toBeNull();
    expect(clic("tel:0600000000")).toBeNull();
    expect(clic("https://crm.test/api/factures/1/pdf")).toBeNull();
    expect(clic("https://crm.test/clients", { target: "_blank" })).toBeNull();
    expect(clic("https://crm.test/clients", { download: true })).toBeNull();
    expect(clic("https://crm.test/clients", { special: true })).toBeNull();
  });
});
