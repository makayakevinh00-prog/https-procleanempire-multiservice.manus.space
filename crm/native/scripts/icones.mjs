/** Recopie les icônes du site (lucide-react, même version) dans src/components/icons-data.ts. À relancer si le site change de version : `node scripts/icones.mjs`. */
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
/** Toutes les icônes importées par les écrans de l'application. */
const SRC = new URL("../../src/", import.meta.url), fichiers = [];
const parcourt = (d) => { for (const f of readdirSync(new URL(d, SRC), { withFileTypes: true })) f.isDirectory() ? parcourt(`${d}${f.name}/`) : /\.tsx?$/.test(f.name) && fichiers.push(d + f.name); };
["app/nettoyeur/", "components/nettoyeur/", "components/partenaire/"].forEach(parcourt);
fichiers.push("app/connexion/page.tsx", "components/crm/page-header.tsx", ...["cleaner-tabs", "cleaner-photo", "depart", "permissions", "header", "gate", "route-choice"].map((f) => `components/agent/${f}.tsx`));
// PCE Gestion : les écrans du CRM.
const CRM = ["", "bienvenue/", "actions/", "recherche/", "clients/", "clients/new/", "clients/[id]/", "clients/[id]/edit/", "planning/", "missions/", "missions/a-verifier/", "missions/problemes/", "missions/[id]/", "factures/", "factures/new/", "factures/[id]/", "factures/[id]/edit/", "messages/"];
fichiers.push("lib/nav-sections.ts", ...CRM.map((d) => `app/(app)/${d}page.tsx`), ...readdirSync(new URL("components/crm/", SRC)).filter((f) => f.endsWith(".tsx")).map((f) => `components/crm/${f}`));
// Icônes appelées par leur nom dans les écrans natifs (src/natif, accueil).
const NATIFS = ["Home", "Users", "ClipboardList", "Receipt", "TrendingUp", "MessageCircle", "LayoutGrid", "Search", "Bell", "ExternalLink", "ChevronRight", "Check", "Repeat", "Clock",
  "Minus", "Plus", "OctagonAlert", "CheckCircle2", "Building2", "CalendarDays", "CalendarPlus", "Shirt", "UserCheck", "UserPlus", "KeyRound", "Palette", "Plug", "ArrowLeftRight", "Mail", "Trash2", "ShieldCheck", "LogOut", "Sparkles", "Navigation", "Hourglass", "PenLine", "Camera", "Phone", "FileText"];
const NAMES = [...new Set([...NATIFS, ...fichiers.flatMap((f) => (/import\s*\{([^}]*)\}\s*from "lucide-react"/.exec(readFileSync(new URL(f, SRC), "utf8"))?.[1] ?? "").split(",").map((x) => x.trim()).filter((x) => x && !x.startsWith("type ")))])].sort();
const dir = new URL("../../node_modules/lucide-react/", import.meta.url);
const index = readFileSync(new URL("dist/esm/lucide-react.js", dir), "utf8");
const out = {};
for (const n of NAMES) {
  const file = index.match(new RegExp(`\\bdefault as ${n}\\b[^;]*from '\\./icons/([a-z0-9-]+)\\.js'`))?.[1];
  if (!file) throw new Error("Icône introuvable : " + n);
  const src = readFileSync(new URL(`dist/esm/icons/${file}.js`, dir), "utf8");
  const nodes = src.match(/createLucideIcon\("[^"]+",\s*(\[[\s\S]*\])\);/)[1];
  out[n] = new Function(`return ${nodes}`)().map(([t, a]) => { const { key, ...p } = a; return [t, p]; });
}
const v = JSON.parse(readFileSync(new URL("package.json", dir), "utf8")).version;
writeFileSync(new URL("../src/components/icons-data.ts", import.meta.url), `/** Fichier généré par scripts/icones.mjs : tracés de lucide-react ${v} (licence ISC), les mêmes que sur le site. */\nexport const ICONS = ${JSON.stringify(out)} as const;\n`);
console.log(Object.keys(out).length, "icônes, version", v);
