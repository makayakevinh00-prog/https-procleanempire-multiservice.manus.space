/**
 * L'application affiche les écrans du site lui-même (../src) avec de vrais composants iPhone.
 * Ici : les fichiers du site sont lus tels quels ; les briques propres au navigateur ou au serveur sont remplacées par celles de src/pont.
 */
const path = require("path");
const fs = require("fs");
const { getDefaultConfig } = require("expo/metro-config");
const config = getDefaultConfig(__dirname);
/** Deux applications, un seul dossier : EXPO_PUBLIC_APP=gestion fabrique « PCE Gestion » (le CRM) ; sinon « PCE ». */
const GESTION = process.env.EXPO_PUBLIC_APP === "gestion";
const SITE = path.resolve(__dirname, "../src"), PONT = path.resolve(__dirname, "src/pont"), ECRANS = path.resolve(__dirname, "src/ecrans");
config.watchFolders = [SITE];

const NATIF = path.resolve(__dirname, "src") + path.sep;
const pont = (f) => path.join(PONT, f);
const REMPLACE = {
  "react/jsx-runtime": pont("jsx-runtime.ts"), "react/jsx-dev-runtime": pont("jsx-runtime.ts"),
  "next/link": pont("next-link.tsx"), "next/image": pont("next-image.tsx"), "next/navigation": pont("next-navigation.ts"), "next/headers": pont("next-headers.ts"), "next": pont("vide.ts"),
  "lucide-react": pont("lucide.tsx"),
  "@/lib/agent": pont("agent.ts"), "@/lib/identity": pont("identity.ts"), "@/lib/native": pont("native.ts"), "@/lib/utils": pont("utils.ts"),
  "@/app/actions/nettoyeur": pont("actions.ts"), "@/app/actions/agent": pont("actions.ts"), "@/app/actions/live": pont("actions.ts"), "class-variance-authority": pont("cva.ts"),
  "@/components/live/job-map": pont("job-map.tsx"), "@/components/partenaire/planning-grid": pont("planning-grid.tsx"), "@/components/partenaire/dock": pont("partner-dock.tsx"),
  "@/components/crm/logo-3d": pont("logo-3d.tsx"), "@/components/nettoyeur/video-capture": path.join(ECRANS, "video-capture.tsx")
};
/** PCE Gestion : la base avec le compte connecté ; tout ce qui demande une clé du serveur passe par /api/crm/app. */
if (GESTION) {
  delete REMPLACE["@/lib/utils"];
  Object.assign(REMPLACE, {
    "@/lib/supabase/server": pont("gestion/supabase.ts"), "@/lib/supabase/browser": pont("gestion/supabase.ts"), "@/lib/online-payment": pont("gestion/online-payment.ts"),
    "@/lib/serveur": pont("gestion/serveur.ts"), "@/lib/qonto": pont("gestion/serveur.ts"), "@/lib/veille-api": pont("gestion/serveur.ts"),
    "leaflet": pont("gestion/leaflet.ts"), "leaflet/dist/leaflet.css": pont("vide.ts"), "next/dynamic": pont("gestion/dynamic.tsx"),
    "server-only": pont("vide.ts"), clsx: pont("gestion/clsx.ts"), "tailwind-merge": pont("gestion/clsx.ts")
  });
}
/** Ce qui ne doit jamais entrer dans l'application : code du serveur, clés, base. */
const INTERDIT = /^@\/(lib\/(automation|supabase|stripe|mail|push|pdf|pay-link|online-payment|partner-billing|serveur|qonto|ai-key|ai-inspect)|app\/(actions|api))/;
const fichier = (p) => { for (const e of [".tsx", ".ts", "/index.tsx", "/index.ts"]) if (fs.existsSync(p + e)) return p + e; return null; };

config.resolver.resolveRequest = (ctx, name, platform) => {
  if (name.startsWith("site/")) return { type: "sourceFile", filePath: fichier(path.join(SITE, name.slice(5))) };
  // Une variante « fichier.gestion.ts » remplace « fichier.ts » dans PCE Gestion.
  if (GESTION && name.startsWith(".") && ctx.originModulePath.startsWith(NATIF)) {
    const base = path.resolve(path.dirname(ctx.originModulePath), name);
    for (const e of [".gestion.ts", ".gestion.tsx"]) if (fs.existsSync(base + e)) return { type: "sourceFile", filePath: base + e };
  }
  if (GESTION && /^@\/app\/actions\/[a-z-]+$/.test(name)) return { type: "sourceFile", filePath: pont("actions.gestion.ts") };
  const from = ctx.originModulePath, duSite = from.startsWith(SITE + path.sep) || from.startsWith(ECRANS + path.sep);
  if (!duSite) return ctx.resolveRequest(ctx, name, platform);
  if (REMPLACE[name]) return { type: "sourceFile", filePath: REMPLACE[name] };
  if (name.startsWith("@/")) {
    if (INTERDIT.test(name)) throw new Error(`Code du serveur refusé dans l'application : ${name} (demandé par ${path.relative(SITE, from)})`);
    const f = fichier(path.join(SITE, name.slice(2)));
    if (!f) throw new Error(`Fichier du site introuvable : ${name}`);
    return { type: "sourceFile", filePath: f };
  }
  if (name.startsWith(".")) return ctx.resolveRequest(ctx, name, platform);
  // Une seule version de React : celle de l'application.
  return ctx.resolveRequest({ ...ctx, originModulePath: path.join(__dirname, "package.json") }, name, platform);
};
module.exports = config;
