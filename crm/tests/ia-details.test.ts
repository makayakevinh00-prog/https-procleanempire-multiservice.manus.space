import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { analyzeDetails, askWith, aiConfigured, parseAfter, parseDetails } from "@/lib/ai-inspect";
import { brightness, luma, sharpness } from "@/lib/frame-quality";

const env = { a: process.env.ANTHROPIC_API_KEY, b: process.env.ANTHROPIC_API_KEY_NEW, f: globalThis.fetch };
const img = { type: "image" as const, source: { type: "base64" as const, media_type: "image/jpeg", data: "AAAA" } };
const ok = (text: string) => new Response(JSON.stringify({ content: [{ type: "thinking", thinking: "" }, { type: "text", text }] }), { status: 200 });
const refus = (status: number, message: string) => new Response(JSON.stringify({ error: { message } }), { status });
/** Faux serveur : répond selon la clé reçue et note les clés essayées. */
function server(answer: (key: string) => Response) {
  const keys: string[] = [];
  globalThis.fetch = (async (_u: unknown, init?: { headers?: Record<string, string> }) => { const k = init!.headers!["x-api-key"] ?? init!.headers!.authorization!; keys.push(k); return answer(k); }) as unknown as typeof fetch;
  return keys;
}
beforeEach(() => { process.env.ANTHROPIC_API_KEY = "sk-ant-api-ancienne"; process.env.ANTHROPIC_API_KEY_NEW = "sk-ant-api-nouvelle"; });
afterEach(() => {
  globalThis.fetch = env.f;
  for (const [k, v] of [["ANTHROPIC_API_KEY", env.a], ["ANTHROPIC_API_KEY_NEW", env.b]] as const) { if (v === undefined) delete process.env[k]; else process.env[k] = v; }
});

describe("clé de l'IA : la seconde prend le relais", () => {
  it("clé refusée ou crédit épuisé : la nouvelle clé est essayée et la réponse arrive", async () => {
    for (const r of [() => refus(401, "invalid x-api-key"), () => refus(400, "Your credit balance is too low")]) {
      const keys = server((k) => (k.endsWith("ancienne") ? r() : ok("{}")));
      expect(await askWith("s", [img], 10)).toEqual({ text: "{}", error: null });
      expect(keys).toEqual(["sk-ant-api-ancienne", "sk-ant-api-nouvelle"]);
    }
  });
  it("une panne qui ne vient pas de la clé n'est pas rejouée avec l'autre clé", async () => {
    const keys = server(() => refus(529, "overloaded"));
    expect((await askWith("s", [img], 10)).error).toContain("529");
    expect(keys).toHaveLength(1);
  });
  it("les deux clés refusées : la raison reste lisible ; aucune clé : non configurée", async () => {
    server(() => refus(401, "invalid x-api-key"));
    expect((await askWith("s", [img], 10)).error).toContain("refusée");
    delete process.env.ANTHROPIC_API_KEY;
    expect(aiConfigured()).toBe(true);
    delete process.env.ANTHROPIC_API_KEY_NEW;
    expect(aiConfigured()).toBe(false);
  });
});

describe("petits détails à l'arrivée", () => {
  it("garde 5 détails au plus, chacun rattaché à une image réelle, sans doublon", () => {
    const d = { zone: "Robinet", see: "traces de calcaire au pied", do: "vinaigre blanc dilué, rincer" };
    expect(parseDetails(JSON.stringify({ details: [{ ...d, image: 2 }, { ...d, image: 3 }, { ...d, zone: "Plinthe", image: 9 }, { ...d, zone: "Joint" }, { zone: "Vide", image: 1 }] }), 4)).toEqual([d]);
    expect(parseDetails(JSON.stringify({ details: Array.from({ length: 12 }, (_, i) => ({ ...d, zone: `z${i}`, image: 1 })) }), 4)).toHaveLength(5);
    expect(parseDetails('{"details":[]}', 4)).toEqual([]);
    expect(parseDetails("illisible", 4)).toBeNull();
  });
  it("IA en panne : aucun détail inventé", async () => {
    server(() => refus(500, "x"));
    expect(await analyzeDetails([{ content_type: "image/jpeg", b64: "AAAA" }], [])).toBeNull();
  });
});

describe("contrôle de fin : exigeant sans abuser", () => {
  const base = { cleaned: ["Sol"], verdict: "reprise", summary: "", confidence: "haute" };
  it("un doute ne fait pas recommencer le nettoyeur, mais un humain regarde (jamais validé tout seul)", () => {
    const r = parseAfter(JSON.stringify({ ...base, remaining: [{ zone: "Miroir", why: "reflet ou trace ?", sure: false }] }))!;
    expect(r).toMatchObject({ verdict: "ok", remaining: [], doubts: [{ zone: "Miroir", why: "reflet ou trace ?" }], confidence: "faible" });
  });
  it("un défaut certain reste à reprendre ; sans précision, l'ancien comportement est gardé", () => {
    const r = parseAfter(JSON.stringify({ ...base, remaining: [{ zone: "Plaque", why: "gras", sure: true }, { zone: "Évier", why: "miettes" }, { zone: "Vitre", why: "?", sure: false }] }))!;
    expect(r.verdict).toBe("reprise");
    expect(r.remaining.map((x) => x.zone)).toEqual(["Plaque", "Évier"]);
    expect(r.doubts!.map((x) => x.zone)).toEqual(["Vitre"]);
    expect(r.confidence).toBe("haute");
  });
  it("les conseils de finition ne bloquent rien : 3 au plus, verdict et confiance inchangés", () => {
    const r = parseAfter(JSON.stringify({ ...base, remaining: [], polish: Array.from({ length: 6 }, (_, i) => ({ zone: `z${i}`, why: "poussière fine" })) }))!;
    expect(r).toMatchObject({ verdict: "ok", confidence: "haute" });
    expect(r.polish).toHaveLength(3);
  });
});

describe("choix de l'image la plus nette", () => {
  const px = (f: (x: number, y: number) => number) => { const d = new Uint8ClampedArray(16 * 16 * 4); for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const i = (y * 16 + x) * 4, v = f(x, y); d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255; } return luma(d); };
  it("une image nette a une meilleure note que la même image floue", () => {
    const net = px((x) => (x % 4 < 2 ? 0 : 255)), flou = px((x) => (x % 4 < 2 ? 110 : 145)), uni = px(() => 128);
    expect(sharpness(net, 16, 16)).toBeGreaterThan(sharpness(flou, 16, 16));
    expect(sharpness(uni, 16, 16)).toBe(0);
  });
  it("mesure la lumière", () => {
    expect(brightness(px(() => 10))).toBeCloseTo(10, 0);
    expect(brightness(px(() => 200))).toBeCloseTo(200, 0);
  });
});
