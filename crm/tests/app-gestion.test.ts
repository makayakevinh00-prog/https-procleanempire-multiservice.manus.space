import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { ICONS } from "../native/src/components/icons-data";
import { CRM as COULEURS } from "../native/src/pont/theme";
import { PROFILE_LINKS, SECTIONS_NAV } from "@/lib/nav-sections";
import { bearer, CRM_ACTIONS, CRM_DOCUMENTS, crmDocument, crmModuleOf, type CrmModule } from "@/lib/crm-app";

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
  it("ne rend que les documents prévus", () => {
    const id = "1b2d9a3b-dc35-4215-9275-15941195b936";
    expect(crmDocument(`/api/factures/${id}/pdf`)).toEqual({ kind: "facture", params: { id }, query: "" });
    expect(crmDocument("/api/compta/export?type=ventes&periode=2026-12")).toEqual({ kind: "export", params: {}, query: "type=ventes&periode=2026-12" });
    for (const k of CRM_DOCUMENTS) expect(lis("src/app/api/crm/app/route.ts")).toContain(`${k}: () => import(`);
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
  /** Espace nettoyeur : ces pages n'y prennent que la préparation des photos, aucun de ses boutons. */
  const IMAGES = "src/components/nettoyeur/live.tsx", AILLEURS = ["bookingLiveAction", "ownerLiveAction", "partnerLiveAction"]; // suivi vu par un client, jamais depuis le CRM
  /** Code du site atteint par ces pages. */
  const vus = new Set<string>(), file = [...pages, "src/components/crm/section-tabs.tsx", "src/components/crm/flash.tsx", "src/lib/accueil.ts"];
  while (file.length) {
    const f = file.pop()!; if (vus.has(f)) continue; vus.add(f);
    for (const [, n] of lis(f).matchAll(/from\s*"([@.][^"]+)"/g)) {
      if (/^@\/(app\/actions\/|lib\/supabase\/|lib\/(?:online-payment|serveur|qonto|veille-api)$|next\/|components\/crm\/logo-3d$)/.test(n!)) continue;
      const base = n!.startsWith("@/") ? `src/${n!.slice(2)}` : path.join(path.dirname(f), n!), g = [".tsx", ".ts"].map((e) => base + e).find((x) => existsSync(path.join(CRM, x)));
      if (g) file.push(g);
    }
  }
  it("possède toutes les pages du CRM : aucune ne s'ouvre sur le site", () => {
    const toutes = (readdirSync(path.join(CRM, "src/app/(app)"), { recursive: true }) as string[]).filter((f) => /(^|\/)page\.tsx$/.test(f)).map((f) => `src/app/(app)/${f}`);
    // L'accueil a son écran dessiné ; l'« open space » animé est une démonstration sortie du menu.
    expect(toutes.filter((p) => !pages.includes(p))).toEqual(["src/app/(app)/page.tsx", "src/app/(app)/jarvis/openspace/page.tsx"].filter((p) => !pages.includes(p)).sort((a, b) => toutes.indexOf(a) - toutes.indexOf(b)));
    for (const { href } of [...SECTIONS_NAV.flatMap((s) => s.tabs), ...PROFILE_LINKS]) expect([href, pages.some((p) => p === `src/app/(app)${href === "/" ? "" : href}/page.tsx`) || href === "/"]).toEqual([href, true]);
  });
  it("sait ouvrir tous les documents que ces pages proposent", () => {
    const liens = new Set([...vus].flatMap((f) => [...lis(f).matchAll(/(?:href|action)=(?:"|\{`)(\/api\/[^"`]+)/g)].map((m) => m[1]!.replace(/\$\{[^}]*(?:slug|type)\}/g, "modele").replace(/\$\{[^}]*number\)\}/g, "F-1").replace(/\$\{[^}]+\}/g, "1b2d9a3b-dc35-4215-9275-15941195b936"))));
    expect(liens.size).toBeGreaterThan(8);
    expect([...liens].filter((l) => !crmDocument(l) && !/^\/api\/(missions\/photo|nettoyeurs\/photo|conciergerie\/reference)\//.test(l))).toEqual([]);
  });
  it("ouvre des pages qui existent", () => { expect(pages.length).toBeGreaterThan(15); expect(pages.filter((p) => !existsSync(path.join(CRM, p)))).toEqual([]); });
  it("sait faire passer toutes les actions de ces pages", () => {
    const utiles = new Set([...vus].filter((f) => f !== IMAGES).flatMap((f) => [...lis(f).matchAll(/import\s*\{([^}]+)\}\s*from\s*"@\/app\/actions\/[^"]+"/g)].flatMap((m) => m[1]!.split(",").map((x) => x.trim().split(" ")[0]!).filter((x) => /Action$/.test(x)))));
    for (const a of ["approveAndSendEmailAction", "rejectPreparedEmailAction"]) { expect(crmModuleOf(a)).toBeNull(); utiles.delete(a); } // validés sur le site seulement
    AILLEURS.forEach((a) => utiles.delete(a));
    expect(utiles.size).toBeGreaterThan(30); expect([...utiles].filter((a) => !crmModuleOf(a))).toEqual([]);
  });
  it("fournit à l'iPhone tout ce que ces pages demandent au navigateur", () => {
    const pont = lis("native/src/pont/navigateur.ts"), a = (k: string) => new RegExp(`ajoute\\((g|nav), "${k}"|g\\.${k} = |"${k}"|\\b${k}:|get ${k}\\(|(?:body|cookie)\\b.*${k}`).test(pont);
    const moteur = ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "requestAnimationFrame", "cancelAnimationFrame"];
    const demandes = new Set([...vus].filter((f) => f !== IMAGES).flatMap((f) => [...lis(f).matchAll(/\b(?:window|document|navigator)\??\.(\w+)|\b(matchMedia|IntersectionObserver|ResizeObserver|MutationObserver|structuredClone)\b/g)].map((m) => m[1] ?? m[2]!)));
    expect([...demandes].filter((k) => !moteur.includes(k) && !a(k))).toEqual([]);
  });
  it("sait faire ce que ces pages demandent à leurs blocs (ref)", () => {
    // Sur l'iPhone un bloc n'a ni closest() ni scrollIntoView() : une seule de ces demandes oubliée, et toute la page tombe.
    const dom = lis("native/src/pont/dom.tsx"), feuille = lis("native/src/pont/gestion/leaflet.ts");
    const demandes = new Set([...vus].filter((f) => f !== IMAGES && f.startsWith("src/")).flatMap((f) => { const s = lis(f), refs = new Set([...s.matchAll(/(\w+) = useRef<HTML/g)].map((m) => m[1])); return [...s.matchAll(/(\w+)\.current\??\s*\.(\w+)\(/g)].filter((m) => refs.has(m[1])).map((m) => m[2]!); }));
    expect(demandes.size).toBeGreaterThan(4);
    expect([...demandes].filter((d) => !new RegExp(`\\b${d}(?::|\\()`).test(dom) && !feuille.includes(`${d}(`))).toEqual([]);
  });
  it("lit les logements sans ambiguïté entre le client et le propriétaire", () => {
    const fichiers = (readdirSync(path.join(CRM, "src"), { recursive: true }) as string[]).filter((f) => /\.tsx?$/.test(f)).map((f) => `src/${f}`);
    expect(fichiers.filter((f) => /from\("concierge_listings"\)\s*\.select\(\s*"[^"]*\bclients\(|concierge_listings\([^)]*\bclients\(/.test(lis(f)))).toEqual([]);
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
  it("n'ouvre la base de démonstration qu'à une adresse qui ne peut appartenir à personne, sans mélanger les connexions", async () => {
    const memoire = new Map<string, string>();
    vi.doMock("../native/src/pont/coffre", () => ({ coffre: { getItem: (k: string) => memoire.get(k) ?? null, setItem: (k: string, v: string) => void memoire.set(k, v), removeItem: (k: string) => void memoire.delete(k) } }));
    vi.stubEnv("EXPO_PUBLIC_SUPABASE_URL", "https://vraie.example"); vi.stubEnv("EXPO_PUBLIC_SUPABASE_ANON_KEY", "k"); vi.stubEnv("EXPO_PUBLIC_SITE_URL", "https://site.example/");
    const ou = "../native/src/pont/gestion/base"; // en variable : les types de l'iPhone n'entrent pas dans ceux du site
    const m = await import(ou);
    for (const x of ["patron@procleanempire.com", "a@invalid.com", "a@example.invalid.fr", "invalid", "", "a@b.invalide"]) expect(m.estAdresseDemo(x), x).toBe(false);
    expect(m.base()).toMatchObject({ url: "https://vraie.example", site: "https://site.example" });
    const vraie = m.base(); m.choisitBase(" Test-Owner@example.INVALID "); const demo = m.base();
    expect(m.enDemo()).toBe(true); expect(demo.url).not.toBe(vraie.url); expect(demo.site).not.toBe(vraie.site); expect(demo.trousseau).not.toBe(vraie.trousseau);
    const prod = JSON.parse(lis("native/eas.json")).build.production.env; expect(demo.url).not.toBe(prod.EXPO_PUBLIC_SUPABASE_URL); expect(demo.site).not.toBe(prod.EXPO_PUBLIC_SITE_URL);
    m.choisitBase("patron@procleanempire.com"); expect(m.base()).toEqual(vraie); expect(memoire.size).toBe(0);
    vi.doUnmock("../native/src/pont/coffre"); vi.unstubAllEnvs();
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

describe("heure et batterie en haut de l'écran", () => {
  // Sans ce réglage, iOS 27 ignore la couleur demandée : l'heure reste noire sur le fond bleu nuit, illisible.
  it("la couleur demandée par chaque écran est appliquée, dans les deux applications", async () => {
    const { readFileSync } = await import("node:fs");
    const config = JSON.parse(readFileSync("native/app.json", "utf8")).expo;
    expect(config.ios.infoPlist.UIViewControllerBasedStatusBarAppearance).toBe(true);
    expect(readFileSync("native/app.config.js", "utf8")).toContain("...config.ios.infoPlist");
  });
});
