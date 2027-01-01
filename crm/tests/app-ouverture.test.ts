import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { ATTENTE, ouvrePage } from "../native/src/pont/ouverture";

/** L'application ne doit jamais rester sur le rond de chargement. */
const J = "b".repeat(64), dedans = (u: string) => /^\/(nettoyeur|partenaire|connexion)/.test(u);
class Renvoi extends Error { constructor(public url: string) { super("r"); } }
const connexion = (url: string) => async (q: Record<string, string>) => { if (!q.choisir) throw new Renvoi(url); return `espaces ${JSON.stringify(q)}`; };
const renvoi = (e: unknown) => (e instanceof Renvoi ? e.url : null);

describe("ouverture de l'application", () => {
  it("montre le choix des espaces quand le seul espace mémorisé n'existe pas dans l'application", async () => {
    for (const k of ["agent", "linge"]) expect(await ouvrePage("/connexion", {}, connexion(`/${k}/${J}`), renvoi, dedans)).toBe('espaces {"choisir":"1"}');
  });
  it("suit toujours le renvoi vers un espace de l'application", async () => {
    await expect(ouvrePage("/connexion", {}, connexion(`/nettoyeur/${J}`), renvoi, dedans)).rejects.toBeInstanceOf(Renvoi);
  });
  it("ne touche ni aux autres pages, ni aux autres erreurs", async () => {
    await expect(ouvrePage(`/nettoyeur/${J}`, {}, connexion("/agent/x"), renvoi, dedans)).rejects.toBeInstanceOf(Renvoi);
    await expect(ouvrePage("/connexion", {}, async () => { throw new Error("panne"); }, renvoi, dedans)).rejects.toThrow("panne");
  });
  it("le dit quand le chargement dure trop longtemps", () => {
    const p = readFileSync(path.join(__dirname, "../native/src/ecrans/page.tsx"), "utf8");
    expect(ATTENTE).toBeLessThanOrEqual(15_000); expect(p).toMatch(/setTimeout\([^;]*setPanne\([^;]*ATTENTE\)/); expect(p).toContain("/connexion?choisir=1");
  });
});
