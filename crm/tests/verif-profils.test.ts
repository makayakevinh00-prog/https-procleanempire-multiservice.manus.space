import { afterEach, describe, expect, it, vi } from "vitest";
import { analyzeAfter, analyzeBefore, parseAfter, parseBefore, type Img } from "@/lib/ai-inspect";
import { PROFILS, capReprises, detectProfil, pickEvenly, profilOf } from "@/lib/verif-profil";
import { fetchRetry, withRetry } from "@/lib/net-retry";

const B = PROFILS.bureaux, A = PROFILS.airbnb, U = PROFILS.inconnu;
const after = (o: object) => JSON.stringify({ cleaned: ["Sol"], summary: "", confidence: "haute", ...o });

describe("type de lieu", () => {
  it("logement rattaché à une conciergerie = Airbnb, même avec un titre de bureau", () => {
    expect(detectProfil({ hasListing: true, title: "Bureaux Dupont" })).toBe("airbnb");
    expect(detectProfil({ title: "Ménage Airbnb studio Cergy" })).toBe("airbnb");
  });
  it("bureaux et commerces reconnus par le titre ou le client", () => {
    expect(detectProfil({ title: "Ménage bureaux - plateau 2e étage" })).toBe("bureaux");
    expect(detectProfil({ title: "Entretien", client: "IDF Recyclage" })).toBe("bureaux");
    expect(detectProfil({ title: "Ménage boutique" })).toBe("commerce");
    expect(detectProfil({ title: "Vitrerie", client: "SARB Optique" })).toBe("commerce");
  });
  it("dans le doute : inconnu, donc comportement d'origine ; le type déclaré l'emporte", () => {
    expect(detectProfil({ title: "Ménage jeudi" })).toBe("inconnu");
    expect(detectProfil({})).toBe("inconnu");
    expect(detectProfil({ siteType: "Bureaux", hasListing: true })).toBe("bureaux");
    expect(profilOf({ title: "Ménage jeudi" })).toBe(U);
  });
  it("inconnu et Airbnb gardent les réglages d'origine (Airbnb : seul le plafond de reprises change)", () => {
    expect(U.maxReprises).toBeNull();
    expect(A.maxReprises).toBe(2);
    for (const p of [U, A]) {
      expect(p).toMatchObject({ tolerant: false, maxTasks: 14, maxRemaining: 12, afterImages: 16, beforeImages: 12, refImages: 4, tokensAfter: 4000 });
      expect(p.capture).toEqual({ maxFrames: 14, everyMs: 2500, maxPx: 1280, quality: 0.7 });
    }
  });
  it("bureaux : moins et plus légères que le réglage d'origine", () => {
    expect(B.capture.maxFrames).toBeLessThan(A.capture.maxFrames);
    expect(B.capture.maxPx).toBeLessThan(A.capture.maxPx);
    expect(B.maxReprises).toBe(1);
    expect(B.maxTasks).toBeLessThanOrEqual(6);
  });
});

describe("gravité des écarts", () => {
  const raw = after({
    remaining: [{ zone: "Sol open space", why: "pas fait", g: "bloquant" }, { zone: "Vitres", why: "traces", g: "a_noter" }, { zone: "Poubelles", why: "pleines" }],
    missing: ["Salle de réunion"], tasks: [{ n: 1, ok: false, why: "poussière", g: "a_noter" }, { n: 2, ok: false, why: "toilettes sales", g: "bloquant" }], verdict: "reprise"
  });
  it("bureaux : seuls les écarts bloquants (ou sans gravité indiquée) demandent une reprise ; le reste est noté", () => {
    const r = parseAfter(raw, ["Dépoussiérer", "Nettoyer toilettes"], B)!;
    expect(r.verdict).toBe("reprise");
    expect(r.remaining.map((x) => x.zone)).toEqual(["Sol open space", "Poubelles", "Nettoyer toilettes"]);
    expect(r.noted!.map((x) => x.zone)).toEqual(expect.arrayContaining(["Vitres", "Salle de réunion", "Dépoussiérer"]));
    expect(r.remaining.length).toBeLessThanOrEqual(3);
  });
  it("bureaux : tout « à noter » = ménage ok, aucune reprise", () => {
    const r = parseAfter(after({ remaining: [{ zone: "Vitres", why: "traces", g: "a_noter" }, { zone: "Bureau 3", why: "papiers", g: "mineur" }], verdict: "reprise" }), [], B)!;
    expect(r.verdict).toBe("ok"); expect(r.remaining).toEqual([]); expect(r.noted).toHaveLength(2); expect(r.rework_minutes).toBeNull();
  });
  it("bureaux : plus de 3 bloquants = 3 repris, les autres notés", () => {
    const r = parseAfter(after({ remaining: ["a", "b", "c", "d", "e"].map((z) => ({ zone: z, why: "x", g: "bloquant" })), verdict: "reprise", rework_minutes: 20 }), [], B)!;
    expect(r.remaining).toHaveLength(3); expect(r.noted).toHaveLength(2); expect(r.rework_minutes).toBe(20);
  });
  it("zone non refilmée : bloque un logement comme avant, jamais un bureau", () => {
    const j = after({ remaining: [], missing: ["Cuisine"], verdict: "ok" });
    expect(parseAfter(j, [], U)!.verdict).toBe("reprise");
    expect(parseAfter(j, [], A)!.verdict).toBe("reprise");
    const b = parseAfter(j, [], B)!;
    expect(b.verdict).toBe("ok"); expect(b.noted![0]!.zone).toBe("Cuisine");
  });
  it("profil strict : rien ne change (pas de gravité, tout écart demande une reprise)", () => {
    const r = parseAfter(raw, ["Dépoussiérer", "Nettoyer toilettes"], A)!;
    expect(r.noted).toBeUndefined();
    expect(r.remaining.map((x) => x.zone)).toEqual(["Sol open space", "Vitres", "Poubelles", "Salle de réunion", "Dépoussiérer", "Nettoyer toilettes"]);
    expect(parseAfter(raw, ["Dépoussiérer", "Nettoyer toilettes"])).toEqual(r);
  });
});

describe("au plus une reprise pour un lieu professionnel", () => {
  const rep: Parameters<typeof capReprises>[0] & { noted?: { zone: string; why: string }[]; reprises?: number } = { remaining: [{ zone: "Sol", why: "pas fait" }], verdict: "reprise", summary: "À reprendre", rework_minutes: 15 };
  it("première reprise permise, comptée", () => {
    const r = capReprises(rep, 0, B);
    expect(r.verdict).toBe("reprise"); expect(r.reprises).toBe(1); expect(r.remaining).toHaveLength(1);
  });
  it("seconde reprise refusée : points notés, verdict ok, plus de temps de reprise", () => {
    const r = capReprises(rep, 1, B);
    expect(r.verdict).toBe("ok"); expect(r.remaining).toEqual([]); expect(r.noted).toEqual([{ zone: "Sol", why: "pas fait" }]); expect(r.rework_minutes).toBeNull();
    expect(r.summary).toMatch(/aucune nouvelle reprise/);
  });
  it("sans écart : pas de reprise comptée ; profil strict : jamais plafonné", () => {
    expect(capReprises({ ...rep, remaining: [], verdict: "ok" }, 0, B).reprises).toBe(0);
    expect(capReprises(rep, 5, U)).toBe(rep);
  });
  it("Airbnb : deux reprises permises, comptées ; la troisième est refusée (points notés, verdict ok)", () => {
    const r1 = capReprises(rep, 0, A), r2 = capReprises(rep, 1, A), r3 = capReprises(rep, 2, A);
    expect(r1.verdict).toBe("reprise"); expect(r1.reprises).toBe(1);
    expect(r2.verdict).toBe("reprise"); expect(r2.reprises).toBe(2); expect(r2.remaining).toHaveLength(1);
    expect(r3.verdict).toBe("ok"); expect(r3.remaining).toEqual([]); expect(r3.noted).toEqual([{ zone: "Sol", why: "pas fait" }]);
    expect(r3.rework_minutes).toBeNull(); expect(r3.summary).toMatch(/après 2 reprises.*aucune nouvelle reprise/);
    expect(capReprises(rep, 9, A).verdict).toBe("ok");
  });
  it("Airbnb : un ménage sans écart n'est pas compté comme reprise", () => {
    expect(capReprises({ ...rep, remaining: [], verdict: "ok" }, 2, A)).toMatchObject({ verdict: "ok", reprises: 2 });
  });
  it("Airbnb : le plafond ne change pas ce que le modèle voit ni la façon de lire sa réponse", async () => {
    expect(A.tolerant).toBe(false);
    expect(parseAfter(after({ remaining: [{ zone: "Sol", why: "x" }], verdict: "reprise" }), [], A)!.noted).toBeUndefined();
  });
});

describe("liste de tâches courte et priorisée", () => {
  const raw = JSON.stringify({ items: Array.from({ length: 9 }, (_, i) => ({ zone: `z${i}`, todo: "x" })), tasks: Array.from({ length: 10 }, (_, i) => `Tâche ${i + 1}`), refilm: [{ zone: "a", why: "b" }, { zone: "c", why: "d" }], tips: [{ surface: "Sol", product: "p", how: "h" }] });
  it("bureaux : 6 tâches au plus dans l'ordre reçu, 5 points, 1 zone à refilmer, pas de conseils", () => {
    const r = parseBefore(raw, B)!;
    expect(r.tasks).toEqual(["Tâche 1", "Tâche 2", "Tâche 3", "Tâche 4", "Tâche 5", "Tâche 6"]);
    expect(r.items).toHaveLength(5); expect(r.refilm).toHaveLength(1); expect(r.tips).toEqual([]);
  });
  it("lieu inconnu : comme avant (10 tâches, 9 points, 2 refilm, conseils)", () => {
    const r = parseBefore(raw)!;
    expect(r.tasks).toHaveLength(10); expect(r.items).toHaveLength(9); expect(r.refilm).toHaveLength(2); expect(r.tips).toHaveLength(1);
  });
});

describe("images : moins nombreuses, dans l'ordre chronologique", () => {
  it("pickEvenly garde l'ordre, les extrémités, et ne touche pas une liste assez courte", () => {
    const l = Array.from({ length: 16 }, (_, i) => i);
    const p = pickEvenly(l, 8);
    expect(p).toHaveLength(8); expect(p[0]).toBe(0); expect(p[7]).toBe(15); expect([...p].sort((a, b) => a - b)).toEqual(p);
    expect(pickEvenly([1, 2, 3], 8)).toEqual([1, 2, 3]); expect(pickEvenly(l, 0)).toEqual([]);
  });
});

describe("requêtes envoyées au modèle", () => {
  const bodies: any[] = [];
  const mock = (reply = "{}") => vi.stubGlobal("fetch", async (_u: string, init: any) => { bodies.push(JSON.parse(init.body)); return new Response(JSON.stringify({ content: [{ type: "text", text: reply }] }), { status: 200 }); });
  const imgs = (n: number): Img[] => Array.from({ length: n }, (_, i) => ({ content_type: "image/jpeg", b64: `IMG${String(i).padStart(2, "0")}` }));
  const order = (b: any) => b.messages[0].content.filter((c: any) => c.type === "image").map((c: any) => c.source.data);
  const text = (b: any) => b.messages[0].content.filter((c: any) => c.type === "text").map((c: any) => c.text).join("\n");
  afterEach(() => { bodies.length = 0; vi.unstubAllGlobals(); delete process.env.ANTHROPIC_MODEL_RAPIDE; });
  process.env.ANTHROPIC_API_KEY = "sk-ant-api-test";

  it("fin de ménage en bureaux : 8 images au plus (chronologiques), consigne « essentiel », pas de contrôle d'objets, réponse courte", async () => {
    mock(after({ remaining: [], verdict: "ok" }));
    await analyzeAfter(imgs(16), null, undefined, imgs(12), B);
    const b = bodies[0];
    const o = order(b);
    expect(o.length).toBeLessThanOrEqual(16); // 8 de fin + 8 d'arrivée
    const fin = o.slice(-8);
    expect([...fin].sort()).toEqual(fin); expect(fin[0]).toBe("IMG00"); expect(fin[7]).toBe("IMG15");
    expect(text(b)).toContain("LIEU PROFESSIONNEL"); expect(text(b)).not.toContain("OBJETS (important");
    expect(b.max_tokens).toBe(1500);
  });
  it("fin de ménage en logement ou lieu inconnu : toutes les images, contrôle d'objets, consigne d'origine", async () => {
    mock(after({ remaining: [], verdict: "ok" }));
    await analyzeAfter(imgs(16), null);
    await analyzeAfter(imgs(16), null, undefined, [], A);
    for (const b of bodies) { expect(order(b)).toHaveLength(16); expect(text(b)).toContain("OBJETS (important"); expect(text(b)).not.toContain("LIEU PROFESSIONNEL"); expect(b.max_tokens).toBe(4000); }
    expect(text(bodies[0])).toBe(text(bodies[1]));
  });
  it("arrivée en bureaux : consigne courte, pas de conseils produits, modèle rapide si réglé ; inconnu : inchangé", async () => {
    process.env.ANTHROPIC_MODEL_RAPIDE = "modele-rapide-test";
    mock(JSON.stringify({ items: [], tasks: ["Vider les poubelles"] }));
    await analyzeBefore(imgs(5), "", "", B);
    await analyzeBefore(imgs(5), "", "");
    const [b, u] = bodies;
    expect(b.model).toBe("modele-rapide-test"); expect(b.max_tokens).toBe(1800);
    expect(text(b)).toContain("PROFESSIONNEL"); expect(text(b)).not.toContain('"tips"');
    expect(u.model).not.toBe("modele-rapide-test"); expect(u.max_tokens).toBe(4000); expect(text(u)).toContain('"tips"');
  });
});

describe("nouvelle tentative réseau", () => {
  const sleep = async () => undefined;
  it("réessaie après une coupure puis réussit ; abandonne après les essais prévus", async () => {
    let n = 0;
    expect(await withRetry(async () => { if (++n < 3) throw new TypeError("Failed to fetch"); return "ok"; }, { sleep })).toBe("ok");
    expect(n).toBe(3);
    let m = 0;
    await expect(withRetry(async () => { m++; throw new TypeError("coupé"); }, { sleep })).rejects.toThrow("coupé");
    expect(m).toBe(3);
  });
  it("fetchRetry : 503 et 429 réessayés, 4xx définitif (refus, photo trop lourde)", async () => {
    const seq = (codes: number[]) => { let i = 0; vi.stubGlobal("fetch", async () => new Response("{}", { status: codes[Math.min(i++, codes.length - 1)]! })); return () => i; };
    let calls = seq([503, 429, 200]);
    expect((await fetchRetry("/x", {}, { sleep })).status).toBe(200); expect(calls()).toBe(3);
    calls = seq([403, 200]);
    expect((await fetchRetry("/x", {}, { sleep })).status).toBe(403); expect(calls()).toBe(1);
    calls = seq([500]);
    expect((await fetchRetry("/x", {}, { sleep })).status).toBe(500); expect(calls()).toBe(3);
    vi.unstubAllGlobals();
  });
});
