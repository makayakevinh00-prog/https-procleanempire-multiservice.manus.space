import { describe, it, expect } from "vitest";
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
