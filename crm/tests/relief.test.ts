import { describe, it, expect } from "vitest";
import { feteAFaire, inclinaison, objectifAtteint } from "@/lib/relief";

describe("relief de l'accueil", () => {
  it("penche la carte vers la souris, sans dépasser l'angle prévu", () => {
    expect(inclinaison(50, 50, 100, 100, 4)).toEqual({ rx: 0, ry: 0 });
    expect(inclinaison(100, 0, 100, 100, 4)).toEqual({ rx: 4, ry: 4 });
    expect(inclinaison(0, 100, 100, 100, 4)).toEqual({ rx: -4, ry: -4 });
    expect(inclinaison(900, -900, 100, 100, 4)).toEqual({ rx: 4, ry: 4 });
    expect(inclinaison(10, 10, 0, 0, 4)).toEqual({ rx: 0, ry: 0 });
  });
  it("reconnaît un objectif atteint sans se tromper quand il n'y en a pas", () => {
    expect(objectifAtteint(2500, 2500)).toBe(true);
    expect(objectifAtteint(2499.99, 2500)).toBe(false);
    expect(objectifAtteint(100, null)).toBe(false);
    expect(objectifAtteint(0, 0)).toBe(false);
  });
  it("ne fête l'objectif qu'une fois", () => {
    expect(feteAFaire(3000, 2500, false)).toBe(true);
    expect(feteAFaire(3000, 2500, true)).toBe(false);
    expect(feteAFaire(1000, 2500, false)).toBe(false);
  });
});
