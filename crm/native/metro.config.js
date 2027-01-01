/**
 * L'application affiche les écrans du site lui-même (../src) avec de vrais composants iPhone.
 * Ici : les fichiers du site sont lus tels quels ; les briques propres au navigateur ou au serveur sont remplacées par celles de src/pont.
 */
const path = require("path");
const fs = require("fs");
const { getDefaultConfig } = require("expo/metro-config");
const config = getDefaultConfig(__dirname);
const SITE = path.resolve(__dirname, "../src"), PONT = path.resolve(__dirname, "src/pont"), ECRANS = path.resolve(__dirname, "src/ecrans");
config.watchFolders = [SITE];

const pont = (f) => path.join(PONT, f);
const REMPLACE = {
  "react/jsx-runtime": pont("jsx-runtime.ts"), "react/jsx-dev-runtime": pont("jsx-runtime.ts"),
  "next/link": pont("next-link.tsx"), "next/image": pont("next-image.tsx"), "next/navigation": pont("next-navigation.ts"), "next/headers": pont("next-headers.ts"), "next": pont("vide.ts"),
  "lucide-react": pont("lucide.tsx"),
  "@/lib/agent": pont("agent.ts"), "@/lib/identity": pont("identity.ts"), "@/lib/native": pont("native.ts"), "@/lib/utils": pont("utils.ts"),
  "@/app/actions/nettoyeur": pont("actions.ts"), "@/app/actions/agent": pont("actions.ts"), "@/app/actions/live": pont("actions.ts"), "class-variance-authority": pont("cva.ts"),
  "@/components/live/job-map": pont("job-map.tsx"), "@/components/partenaire/planning-grid": pont("planning-grid.tsx"),
  "@/components/crm/logo-3d": pont("logo-3d.tsx"), "@/components/nettoyeur/video-capture": path.join(ECRANS, "video-capture.tsx")
};
/** Ce qui ne doit jamais entrer dans l'application : code du serveur, clés, base. */
const INTERDIT = /^@\/(lib\/(automation|supabase|stripe|mail|push|pdf|pay-link|online-payment|partner-billing)|app\/(actions|api))/;
const fichier = (p) => { for (const e of [".tsx", ".ts", "/index.tsx", "/index.ts"]) if (fs.existsSync(p + e)) return p + e; return null; };

config.resolver.resolveRequest = (ctx, name, platform) => {
  if (name.startsWith("site/")) return { type: "sourceFile", filePath: fichier(path.join(SITE, name.slice(5))) };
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
