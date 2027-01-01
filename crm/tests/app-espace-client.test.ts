import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { APP_ACTIONS, readArgs } from "@/lib/app-actions";
import { readable } from "@/lib/marque";
import { ICONS } from "../native/src/components/icons-data";

const CRM = path.resolve(__dirname, ".."), lis = (f: string) => readFileSync(path.join(CRM, f), "utf8"), D = "native/src/ecrans/client";
const ecrans = readdirSync(path.join(CRM, D)).map((f) => `${D}/${f}`), code = [...ecrans, "native/src/natif/barre-client.tsx", "native/src/natif/champs.tsx"].map(lis).join("\n");
vi.mock("../native/src/pont/agent", () => ({ agentClient: () => ({ rpc: (f: string) => Promise.resolve(rep[f] ?? { data: null, error: null }) }) }));
let rep: Record<string, { data: unknown; error: { message: string } | null }> = {};

describe("espace des propriétaires dans l'application", () => {
  it("n'appelle que des actions permises, et le site garde chaque rubrique", () => {
    const a = new Set([...code.matchAll(/"(partner\w+Action)"/g)].map((m) => m[1]!));
    expect([...a].sort()).toEqual(["partnerBrandAction", "partnerLinenAction", "partnerSaveListingAction", "partnerTeamAddAction", "partnerTeamListingAction", "partnerTeamStatusAction"]);
    for (const x of a) expect(APP_ACTIONS as readonly string[]).toContain(x);
    const site = /const VIEWS[\s\S]*?const view /.exec(lis("src/app/partenaire/[token]/page.tsx"))![0], rubriques = [...site.matchAll(/\["(\w+)", "[^"]+"\]/g)].map((m) => m[1]!), barre = lis("native/src/natif/barre-client.tsx");
    for (const r of new Set(rubriques)) expect(barre, r).toMatch(new RegExp(`("${r}"|\\b${r}: \\[)`));
  });
  it("ne parle jamais de prix d'abonnement ni de paiement", () => {
    for (const t of [code, lis("src/components/partenaire/activation.tsx")]) expect(t).not.toMatch(/99 ?€|abonnement\b(?!,)[^*]*€|Stripe|PlanChoice|partnerCheckout|stripe\.com/);
  });
  it("possède le dessin de chaque icône", () => {
    const noms = new Set<string>(); for (const [, n] of code.matchAll(/(?:nom|icone)[=:]\s*\{?[^">]*?"([A-Z][a-z]+(?:[A-Z]\w*|\d)?)"/g)) noms.add(n!);
    for (const [, n] of lis("native/src/natif/barre-client.tsx").matchAll(/"([A-Z][A-Za-z0-9]+)"(?:\]|, "#)/g)) noms.add(n!);
    const connues = [...noms].filter((n) => n in ICONS); expect(connues.length).toBeGreaterThan(15);
    for (const n of ["Minus", "Camera", "Palette", "Plug", "Hourglass", "UserCheck", "OctagonAlert", "Sparkles", "CalendarPlus", "PenLine"]) expect(n in ICONS, n).toBe(true);
  });
  it("rend la main à la page du site : pas activé, géré par une conciergerie, ancienne base", async () => {
    const { lit } = await import("../native/src/ecrans/client/donnees"), ok = { data: { today: "2027-01-01", listings: [], jobs: [] }, error: null }, p = (x: object) => ({ data: { kind: "proprietaire", ...x }, error: null });
    rep = { partner_overview: { data: null, error: { message: "ABONNEMENT: x" } }, partner_profile: p({}) }; expect(await lit("t", "tableau")).toBeNull();
    rep = { partner_overview: ok, partner_profile: p({ managed: true }) }; expect(await lit("t", "tableau")).toBeNull();
    rep = { partner_overview: ok, partner_profile: { data: null, error: { message: "fonction absente" } } }; expect(await lit("t", "tableau")).toBeNull();
    rep = { partner_overview: ok, partner_profile: p({}) }; expect((await lit("t", "tableau"))?.direct).toEqual([]);
    expect(await lit("t", "marque")).toBeNull(); expect(await lit("t", "equipe")).toBeNull();
  });
  it("reçoit un petit logo, et refuse tout autre fichier", () => {
    const f = (x: object) => (readArgs([{ __fd: [["logo", { __fichier: x }]] }])![0] as FormData).get("logo");
    const b = f({ type: "image/png", base64: Buffer.from("abc").toString("base64") }); expect(b).toBeInstanceOf(File); expect([(b as File).size, (b as File).type]).toEqual([3, "image/png"]);
    expect(f({ type: "text/html", base64: "YWJj" })).toBe(""); expect(f({ type: "image/png", base64: "a".repeat(410_001) })).toBe(""); expect(f({ type: "image/svg+xml", base64: "YWJj" })).toBe(""); expect(f({ type: "image/png", base64: "<x>" })).toBe("");
  });
  it("assombrit une couleur trop claire", () => { expect(readable("#004aad")).toBe("#004aad"); expect(readable("#ffe600")).not.toBe("#ffe600"); expect(readable("n'importe quoi")).toMatch(/^#[0-9a-f]{6}$/); });
});
