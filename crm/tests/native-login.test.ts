import { describe, it, expect } from "vitest";
import { CODE_LENGTH, codeValid, currentCode, makeLimiter, normalizeCode, prettyCode } from "@/lib/native-login";

const S = "secret-de-test";
const T0 = Date.UTC(2026, 11, 14, 11, 0, 0);

describe("connexion de l'application nettoyeur par e-mail", () => {
  it("un code de 8 caractères, stable dans la plage de 10 minutes", () => {
    const c = currentCode(S, "lea@x.test", T0);
    expect(c).toHaveLength(CODE_LENGTH);
    expect(c).toMatch(/^[2-9A-HJ-NP-Z]+$/);
    expect(currentCode(S, "lea@x.test", T0 + 60_000)).toBe(c);
  });
  it("accepte le code tapé avec tiret, espaces et minuscules", () => {
    const c = currentCode(S, "lea@x.test", T0);
    expect(codeValid(S, "lea@x.test", prettyCode(c).toLowerCase(), T0)).toBe(true);
    expect(codeValid(S, "lea@x.test", ` ${c.slice(0, 4)} ${c.slice(4)} `, T0)).toBe(true);
    expect(normalizeCode("ab-cd 12")).toBe("ABCD12");
  });
  it("reste valable dans la plage suivante, puis expire", () => {
    const c = currentCode(S, "lea@x.test", T0);
    expect(codeValid(S, "lea@x.test", c, T0 + 11 * 60_000)).toBe(true);
    expect(codeValid(S, "lea@x.test", c, T0 + 25 * 60_000)).toBe(false);
  });
  it("refuse un autre compte, un autre secret, un code faux ou vide", () => {
    const c = currentCode(S, "lea@x.test", T0);
    expect(codeValid(S, "autre@x.test", c, T0)).toBe(false);
    expect(codeValid("autre-secret", "lea@x.test", c, T0)).toBe(false);
    expect(codeValid(S, "lea@x.test", "AAAAAAAA", T0)).toBe(false);
    expect(codeValid(S, "lea@x.test", "", T0)).toBe(false);
    expect(codeValid(S, "lea@x.test", undefined, T0)).toBe(false);
  });
  it("le limiteur coupe après le maximum puis repart", () => {
    const ok = makeLimiter(2, 1000);
    expect([ok("a", 0), ok("a", 10), ok("a", 20)]).toEqual([true, true, false]);
    expect(ok("b", 20)).toBe(true);
    expect(ok("a", 2000)).toBe(true);
  });
});
