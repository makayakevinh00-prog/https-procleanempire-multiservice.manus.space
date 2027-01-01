import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { CLEANER_CSS } from "@/components/agent/theme";
import { APP_ACTIONS } from "@/lib/app-actions";
import { tw, VARS } from "../native/src/pont/tw";

/** L'application iPhone affiche les fichiers du site. Ces contrôles échouent dès qu'un changement du site ne passerait pas dans l'application. */
const CRM = path.resolve(__dirname, ".."), lis = (f: string) => readFileSync(path.join(CRM, f), "utf8");
const liste = (d: string): string[] => readdirSync(path.join(CRM, d), { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? liste(`${d}/${f.name}`) : [`${d}/${f.name}`]));
const pages = [...liste("src/app/nettoyeur"), ...liste("src/app/connexion"), ...liste("src/app/partenaire")].filter((f) => f.endsWith("/page.tsx"));
const routes = lis("native/src/ecrans/routes.ts");

/** Tous les fichiers du site atteints depuis les pages de l'application (sans ceux que l'application remplace). */
const remplaces = new Set(["@/lib/agent", "@/lib/identity", "@/lib/native", "@/lib/utils", "@/components/crm/logo-3d", "@/components/nettoyeur/video-capture", "@/components/live/job-map", "@/components/partenaire/planning-grid", "@/components/partenaire/dock"]);
function atteints() {
  const vus = new Set<string>(), file = pages.filter((p) => routes.includes(p.replace("src/", "site/").replace(".tsx", "")));
  file.push("src/components/agent/cleaner-dock.tsx");
  while (file.length) {
    const f = file.pop()!; if (vus.has(f)) continue; vus.add(f);
    for (const [, n] of lis(f).matchAll(/(?:from|import\()\s*"([@.][^"]+)"/g)) {
      if (remplaces.has(n!) || n!.startsWith("@/app/actions/")) continue;
      const base = n!.startsWith("@/") ? `src/${n!.slice(2)}` : path.join(path.dirname(f), n!);
      const g = [".tsx", ".ts", "/index.tsx", "/index.ts"].map((e) => base + e).find((x) => existsSync(path.join(CRM, x)));
      if (g) file.push(g);
    }
  }
  return [...vus];
}
const fichiers = atteints();

describe("application iPhone identique au site", () => {
  it("ouvre chaque page des espaces nettoyeur et client", () => {
    const absentes = pages.filter((p) => !routes.includes(p.replace("src/", "site/").replace(".tsx", "")));
    // L'inscription d'une conciergerie mène à un abonnement : elle reste sur le site.
    expect(absentes).toEqual(["src/app/partenaire/inscription/page.tsx"]);
  });

  it("utilise exactement les couleurs du site", () => {
    const site: Record<string, string> = {};
    for (const [, bloc] of CLEANER_CSS.matchAll(/^\.agent-app\{([^}]+)\}/gm)) for (const [, k, v] of bloc!.matchAll(/(--a-[a-z]+):(#[0-9a-f]+)/g)) site[k!] = v!;
    expect(Object.keys(site).length).toBeGreaterThan(10);
    expect(VARS).toEqual(site);
  });

  it("autorise toutes les actions utilisées par ces pages", () => {
    const utiles = new Set(fichiers.flatMap((f) => [...lis(f).matchAll(/import\s*\{([^}]+)\}\s*from\s*"@\/app\/actions\/[^"]+"/g)].flatMap((m) => m[1]!.split(",").map((x) => x.trim().split(" ")[0]!).filter((x) => /Action$/.test(x)))));
    expect(utiles.size).toBeGreaterThan(15);
    // Actions des agents et des livreurs : présentes dans des fichiers partagés, jamais appelées depuis l'espace nettoyeur.
    // Marque et clé d'API : ces deux rubriques s'ouvrent sur le site. Direction et réservation : même fichier, autre écran.
    const autres = ["courierPingAction", "agentAvatarAction", "agentTrainingSubmitAction", "adminLiveAction", "bookingLiveAction", "partnerBrandAction", "partnerApiKeyAction"];
    expect([...utiles].filter((a) => !autres.includes(a) && !(APP_ACTIONS as readonly string[]).includes(a))).toEqual([]);
  });

  it("possède le dessin de chaque icône", () => {
    const dessins = lis("native/src/components/icons-data.ts");
    const noms = new Set(fichiers.flatMap((f) => [...lis(f).matchAll(/import\s*\{([^}]*)\}\s*from "lucide-react"/g)].flatMap((m) => m[1]!.split(",").map((x) => x.replace(/\btype\b/, "").trim().split(/\s+as\s+/)[0]!).filter((x) => x && !/^Lucide/.test(x)))));
    expect([...noms].filter((n) => !new RegExp(`\\b${n}\\b`).test(dessins))).toEqual([]);
  });

  it("filme avec les mêmes réglages", () => {
    const regle = (s: string) => ["MAX_FRAMES", "EVERY_MS", "MIN_FRAMES"].map((n) => new RegExp(`${n} = (\\d+)`).exec(s)?.[1]);
    expect(regle(lis("native/src/ecrans/video-capture.tsx"))).toEqual(regle(lis("src/components/nettoyeur/video-capture.tsx")));
  });

  it("comprend toutes les mises en forme utilisées", () => {
    // Sans effet visible sur un écran de téléphone figé en mode clair, ou géré par la balise elle-même (« pce-bar » : courte apparition des barres du fond, fixes dans l'application).
    const SANS_EFFET = /^(transition.*|duration-.*|ease-.*|cursor-.*|select-.*|outline-none|antialiased|appearance-none|will-change-.*|group|peer|isolate|not-italic|tabular-nums|backdrop-.*|scroll-.*|overscroll-.*|touch-.*|sr-only|resize-none|origin-.*|animate-spin|text-balance|text-pretty|agent-app|a-simple|a-logo|w-auto|h-auto|normal-case|list-none|list-inside|underline-offset-.*|break-.*|overflow-.*|order-.*|col-span-.*|row-span-.*|relative|contents|inline|block|table-.*|align-.*|select-all|font-mono|pce-app|partner-crm|pce-ambient|pce-card|pce-lift|pce-nav-link|w-\[var\(--nav-w\)\]|rounded-r|whitespace-.*|decoration-.*|justify-start|snap-.*|pce-bar)$/;
    const vide = JSON.stringify(tw("")), inconnues = new Map<string, string>();
    for (const f of fichiers) for (const [, a, b, c] of lis(f).matchAll(/className=(?:"([^"]*)"|\{`([^`]*)`\}|\{"([^"]*)"\})/g))
      for (const x of (a ?? b ?? c ?? "").replace(/\$\{[^}]*\}/g, " ").split(/\s+/)) {
        if (!x || x.includes(":") || /["'?{}$]/.test(x) || SANS_EFFET.test(x)) continue;
        if (JSON.stringify(tw(x)) === vide) inconnues.set(x, f);
      }
    expect([...inconnues]).toEqual([]);
  });

  it("ne laisse entrer ni abonnement, ni clé, ni paiement du serveur", () => {
    for (const a of ["partnerCheckoutAction", "partnerPortalAction", "partnerApiKeyAction", "partnerSignupAction"]) expect(APP_ACTIONS as readonly string[]).not.toContain(a);
    const interdits = ["src/lib/partner-billing.ts", "src/lib/pay-link.ts", "src/lib/online-payment.ts", "src/lib/stripe.ts"];
    expect(fichiers.filter((f) => interdits.includes(f) || f.startsWith("src/lib/pdf"))).toEqual([]);
    expect(lis("native/src/pont/dom.tsx")).toContain("partenaire\\/inscription");
  });

  it("s'appelle PCE", () => { expect(JSON.parse(lis("native/app.json")).expo.name).toBe("PCE"); });
});
