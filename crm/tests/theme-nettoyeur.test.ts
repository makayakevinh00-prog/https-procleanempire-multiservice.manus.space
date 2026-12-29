import { describe, expect, it } from "vitest";
import { execSync } from "node:child_process";
import { CLEANER_CSS, FIELD_CSS } from "@/components/agent/theme";

const lum = (hex: string) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!; };
const contrast = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x! + 0.05) / (y! + 0.05); };
const last = (css: string, name: string) => [...css.matchAll(new RegExp(`\\.agent-app\\{[^}]*--${name}:(#[0-9a-f]{6})`, "g"))].pop()![1]!;

describe("thème de l'application des nettoyeurs", () => {
  it("prend le bleu de l'entreprise sans changer celui des autres espaces", () => {
    expect(last(CLEANER_CSS, "a-pri")).toBe("#004aad");
    expect(last(FIELD_CSS, "a-pri")).toBe("#1e3a6e");
  });
  it("reste lisible : texte blanc sur les boutons, bleu sur fond clair", () => {
    expect(contrast("#ffffff", last(CLEANER_CSS, "a-pri"))).toBeGreaterThan(4.5);
    expect(contrast(last(CLEANER_CSS, "a-pri"), last(CLEANER_CSS, "a-soft"))).toBeGreaterThan(4.5);
  });
  it("ne laisse plus l'ancien bleu dans les écrans des nettoyeurs", () => {
    expect(execSync("grep -rlE '#1e3a6e|30,58,110' src/app/nettoyeur src/components/nettoyeur || true").toString()).toBe("");
  });
});
