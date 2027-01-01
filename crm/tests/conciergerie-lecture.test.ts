import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const SRC = path.join(__dirname, "../src");
describe("lecture des logements", () => {
  it("dit toujours s'il s'agit du client ou du propriétaire", () => {
    // Un logement est lié aux clients de deux façons : sans précision, la base refuse la lecture et la page reste vide.
    const fichiers = (readdirSync(SRC, { recursive: true }) as string[]).filter((f) => /\.tsx?$/.test(f));
    expect(fichiers.filter((f) => /from\("concierge_listings"\)\s*\.select\(\s*"[^"]*\bclients\(|concierge_listings\([^)]*\bclients\(/.test(readFileSync(path.join(SRC, f), "utf8")))).toEqual([]);
  });
});
