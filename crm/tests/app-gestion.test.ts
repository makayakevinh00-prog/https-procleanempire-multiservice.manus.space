import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { ICONS } from "../native/src/components/icons-data";
import { CRM as COULEURS } from "../native/src/pont/theme";
import { bearer, CRM_ACTIONS, crmDocument, crmModuleOf, type CrmModule } from "@/lib/crm-app";

/** PCE Gestion : la porte d'entrée n'ouvre que ce qui est prévu, et l'application suit le site. */
const CRM = path.resolve(__dirname, ".."), lis = (f: string) => readFileSync(path.join(CRM, f), "utf8");
const jeton = (exp: unknown) => `Bearer a.${Buffer.from(JSON.stringify({ exp })).toString("base64url")}.c`;
const MODULES = Object.keys(CRM_ACTIONS) as CrmModule[];
const corps = (src: string, a: string) => { const i = src.search(new RegExp(`export (async function|const) ${a}\\b`)); return i < 0 ? "" : src.slice(i, i + 900); };

describe("porte d'entrée de PCE Gestion", () => {
  it("ne connaît que des actions qui existent et qui vérifient d'abord les droits", () => {
    const fautes = MODULES.flatMap((m) => { const s = lis(`src/app/actions/${m}.ts`); return CRM_ACTIONS[m].filter((a) => !/requireOwner\(|requireAccess\(/.test(corps(s, a))).map((a) => `${m}/${a}`); });
    expect(fautes).toEqual([]);
  });
  it("refuse toute autre action", () => {
    for (const a of ["toString", "constructor", "__proto__", "supprimerToutAction", "", null, 3, {}]) expect(crmModuleOf(a)).toBeNull();
    expect(crmModuleOf("createClientAction")).toBe("clients");
  });
  it("ne rend que le PDF d'une facture", () => {
    const id = "1b2d9a3b-dc35-4215-9275-15941195b936";
    expect(crmDocument(`/api/factures/${id}/pdf`)).toEqual({ kind: "facture", id });
    for (const p of [`/api/factures/${id}/pdf/..`, `/api/factures/${id}`, "/api/factures/../pdf", `//x/api/factures/${id}/pdf`, null, 1]) expect(crmDocument(p)).toBeNull();
  });
  it("lit la durée restante du jeton et refuse une forme inconnue", () => {
    expect(bearer(jeton(1000), 400_000)?.reste).toBe(600);
    for (const h of [null, "", "Basic abc", "Bearer abc", jeton("demain"), "Bearer a.@@.c", jeton(1) + " x"]) expect(bearer(h)).toBeNull();
  });
  it("demande un jeton dans l'en-tête et ignore les cookies du navigateur", () => {
    const r = lis("src/app/api/crm/app/route.ts");
    expect(r.indexOf("bearer(")).toBeLessThan(r.indexOf("setSession")); expect(r.indexOf("efface();\n  try")).toBeGreaterThan(0); expect(r).toContain("jeton.reste < 90");
    for (const m of MODULES) expect(r).toContain(`@/app/actions/${m}"`);
  });
});

describe("application PCE Gestion", () => {
  const routes = lis("native/src/ecrans/routes.gestion.ts"), pages = [...routes.matchAll(/require\("site\/(.+?)"\)/g)].map((m) => `src/${m[1]}.tsx`);
  /** Code du site atteint par ces pages. */
  const vus = new Set<string>(), file = [...pages, "src/components/crm/section-tabs.tsx", "src/components/crm/flash.tsx", "src/lib/accueil.ts"];
  while (file.length) {
    const f = file.pop()!; if (vus.has(f)) continue; vus.add(f);
    for (const [, n] of lis(f).matchAll(/from\s*"([@.][^"]+)"/g)) {
      if (/^@\/(app\/actions\/|lib\/supabase\/|lib\/online-payment$|components\/crm\/logo-3d$)/.test(n!)) continue;
      const base = n!.startsWith("@/") ? `src/${n!.slice(2)}` : path.join(path.dirname(f), n!), g = [".tsx", ".ts"].map((e) => base + e).find((x) => existsSync(path.join(CRM, x)));
      if (g) file.push(g);
    }
  }
  it("ouvre des pages qui existent", () => { expect(pages.length).toBeGreaterThan(15); expect(pages.filter((p) => !existsSync(path.join(CRM, p)))).toEqual([]); });
  it("sait faire passer toutes les actions de ces pages", () => {
    const utiles = new Set([...vus].flatMap((f) => [...lis(f).matchAll(/import\s*\{([^}]+)\}\s*from\s*"@\/app\/actions\/[^"]+"/g)].flatMap((m) => m[1]!.split(",").map((x) => x.trim().split(" ")[0]!).filter((x) => /Action$/.test(x)))));
    for (const a of ["approveAndSendEmailAction", "rejectPreparedEmailAction"]) { expect(crmModuleOf(a)).toBeNull(); utiles.delete(a); } // validés sur le site seulement
    expect(utiles.size).toBeGreaterThan(30); expect([...utiles].filter((a) => !crmModuleOf(a))).toEqual([]);
  });
  it("fournit à l'iPhone tout ce que ces pages demandent au navigateur", () => {
    const pont = lis("native/src/pont/navigateur.ts"), a = (k: string) => new RegExp(`ajoute\\((g|nav), "${k}"|g\\.${k} = |"${k}"|\\b${k}:|get ${k}\\(|(?:body|cookie)\\b.*${k}`).test(pont);
    const moteur = ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "requestAnimationFrame", "cancelAnimationFrame"];
    const demandes = new Set([...vus].flatMap((f) => [...lis(f).matchAll(/\b(?:window|document|navigator)\??\.(\w+)|\b(matchMedia|IntersectionObserver|ResizeObserver|MutationObserver|structuredClone)\b/g)].map((m) => m[1] ?? m[2]!)));
    expect([...demandes].filter((k) => !moteur.includes(k) && !a(k))).toEqual([]);
  });
  it("n'embarque aucune clé ni service du serveur", () => {
    expect([...vus].filter((f) => /^src\/lib\/(pdf|stripe|pay-link|email|qonto)/.test(f))).toEqual([]);
    for (const f of readdirSync(path.join(CRM, "native/src"), { recursive: true }) as string[]) if (/\.tsx?$/.test(f)) expect(lis(`native/src/${f}`)).not.toMatch(/SERVICE_ROLE|STRIPE_SECRET/);
  });
  it("garde les couleurs du CRM", () => {
    const hex = (h: number, s: number, l: number) => { s /= 100; l /= 100; const a = s * Math.min(l, 1 - l), c = (n: number) => { const k = (n + h / 30) % 12; return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, "0"); }; return `#${c(0)}${c(8)}${c(4)}`; };
    const css = /:root\s*\{([^}]+)\}/.exec(lis("src/app/globals.css"))![1]!, site = Object.fromEntries([...css.matchAll(/--([a-z-]+):\s*([\d.]+)\s+([\d.]+)%\s+([\d.]+)%/g)].map((m) => [m[1]!, hex(+m[2]!, +m[3]!, +m[4]!)]));
    for (const [k, v] of Object.entries(COULEURS)) expect([k, site[k]]).toEqual([k, v]);
  });
  it("affiche des chiffres que le site calcule toujours", () => {
    const type = /type Donnees = \{([\s\S]+?)\n\};/.exec(lis("native/src/ecrans/accueil.gestion.tsx"))![1]!, rendu = lis("src/lib/accueil.ts").split("return {").pop()!;
    for (const [, k] of type.matchAll(/(?:^|; |\n)\s*([a-zA-Z0-9]+):/g)) if (!["id", "label", "value", "goal", "week", "rate"].includes(k!)) expect(rendu).toMatch(new RegExp(`\\b${k}\\b`));
  });
  it("possède le dessin de chaque icône", () => {
    const noms = new Set([...vus].flatMap((f) => [...lis(f).matchAll(/import\s*\{([^}]*)\}\s*from "lucide-react"/g)].flatMap((m) => m[1]!.split(",").map((x) => x.trim()).filter((x) => x && !x.startsWith("type ")))));
    for (const f of ["natif/barre.tsx", "natif/scene.tsx", ...["accueil", "clients", "planning", "factures"].map((e) => `ecrans/${e}.gestion.tsx`)]) for (const [, n] of lis(`native/src/${f}`).matchAll(/(?:<Icone nom|icone)="([A-Z]\w+)"/g)) noms.add(n!);
    expect([...noms].filter((n) => !(n in ICONS))).toEqual([]);
  });
  it("garde la page entière du CRM derrière chaque écran rapide", () => {
    for (const p of ["clients", "planning", "factures"]) expect(routes).toContain(`require("site/app/(app)/${p}/page")`);
    for (const p of ["planning", "factures"]) expect(lis(`native/src/ecrans/${p}.gestion.tsx`)).toContain(`/${p}?complet=1`);
  });
  it("n'appelle, depuis ses écrans rapides, que des actions permises, avec une question avant l'argent et les suppressions", () => {
    const code = ["clients", "planning", "factures"].map((e) => lis(`native/src/ecrans/${e}.gestion.tsx`)).join("\n"), actions = new Set([...code.matchAll(/"(\w+Action)"/g)].map((m) => m[1]!)), question = lis("native/src/pont/actions.gestion.ts");
    expect([...actions].sort()).toEqual(["deleteInterventionAction", "markInvoicePaidAction", "markPastDoneAction", "setInterventionStatusAction"]);
    for (const a of actions) { expect(crmModuleOf(a)).not.toBeNull(); if (a !== "setInterventionStatusAction") expect(question).toContain(`${a}: "`); }
  });
  it("ne sort jamais en mode essai", () => { expect(lis("native/eas.json")).not.toContain("EXPO_PUBLIC_ESSAI"); expect(readFileSync(path.join(CRM, "../.github/workflows/ios-testflight.yml"), "utf8")).not.toContain("EXPO_PUBLIC_ESSAI"); });
  it("a son nom, son identifiant et son icône, sans toucher à PCE", () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const f = require("../native/app.config.js"), config = JSON.parse(lis("native/app.json")).expo, avant = process.env.EXPO_PUBLIC_APP;
    try {
      delete process.env.EXPO_PUBLIC_APP; expect(f({ config })).toBe(config);
      process.env.EXPO_PUBLIC_APP = "gestion"; const g = f({ config });
      expect([g.name, g.ios.bundleIdentifier, g.icon]).toEqual(["PCE Gestion", "com.procleanempire.gestion", "./assets/images/icon-gestion.png"]); expect(g.ios.bundleIdentifier).not.toBe(config.ios.bundleIdentifier);
    } finally { if (avant == null) delete process.env.EXPO_PUBLIC_APP; else process.env.EXPO_PUBLIC_APP = avant; }
    const i = ["public/icons/icon-512.png", "native/assets/images/icon.png", "native/assets/images/icon-gestion.png"].map((x) => readFileSync(path.join(CRM, x)).toString("base64")); expect(new Set(i).size).toBe(3);
  });
});
