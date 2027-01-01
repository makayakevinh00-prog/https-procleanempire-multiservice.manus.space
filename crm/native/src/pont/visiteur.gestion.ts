import { Platform } from "react-native";
import { ROUTES } from "../ecrans/routes.gestion";
import { va } from "./ecran";
import { createClient } from "./gestion/supabase";
import { visite } from "./visite";

/**
 * Essai automatique (jamais dans une vraie fabrication, voir _layout.tsx) : se connecte à la base d'essai, ouvre chaque page du CRM l'une après l'autre,
 * et écrit dans un fichier celles qui ne s'affichent pas. Aucune action n'est lancée : seulement des lectures.
 */
/** Où trouver un numéro de fiche pour les pages qui en demandent un. */
const TABLE: Record<string, string> = { clients: "clients", missions: "interventions", factures: "invoices", devis: "quotes", contrats: "contracts", sites: "sites", fournisseurs: "suppliers", veille: "competitors", "conciergerie/reference": "concierge_listings", "conciergerie/veille": "concierge_listings" };
const attend = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function visiteTout(email: string, password: string) {
  const sb = createClient(), bilan: { path: string; etat: string; detail: string }[] = [];
  const range = async (fini: boolean) => {
    const texte = JSON.stringify({ fini, bilan });
    if (Platform.OS === "web") { (globalThis as any).__bilan = { fini, bilan }; return; }
    const { File, Paths } = await import("expo-file-system"), f = new File(Paths.document, "visite.json");
    if (f.exists) f.delete(); f.create(); f.write(texte);
  };
  let avant = "";
  const { error } = await sb.auth.signInWithPassword({ email, password });
  if (error) { bilan.push({ path: "connexion", etat: "ko", detail: error.message }); return range(true); }
  const [i, n] = ((globalThis as any).__part as [number, number] | undefined) ?? [0, 1]; // plusieurs visites en même temps, pour aller plus vite
  for (const [re] of ROUTES.filter((_, k) => k % n === i)) {
    let path = re.source.replace(/\\\//g, "/").replace(/^\^|\$$/g, "");
    if (path === "/login") continue;
    if (path.startsWith("/jarvis/(")) path = "/jarvis/finance";
    if (path.includes("(")) {
      const table = TABLE[path.slice(1, path.indexOf("/("))], { data } = table ? await sb.from(table).select("id").limit(1).maybeSingle() : { data: null };
      if (!data) { bilan.push({ path: path.replace(/\(.*\)/, "…"), etat: "sans fiche", detail: table ?? "" }); continue; }
      path = path.replace(/\([^)]*\)/, String(data.id));
    }
    const r = await new Promise<{ etat: string; detail: string }>((ok) => {
      const t = setTimeout(() => ok({ etat: "ko", detail: "rien après 20 s" }), 20_000);
      visite.note = (p, etat, detail) => { if (p !== path && p === avant) return; clearTimeout(t); ok(p === path ? { etat, detail } : { etat: etat === "ok" ? "renvoi" : etat, detail: `vers ${p} ${detail}` }); };
      va(path, true);
    });
    // Le site en ligne ne reconnaît pas le compte de la base d'essai : ces pages sont vérifiées à part, avec un site d'essai.
    if (r.etat === "ko" && r.detail === "Connexion expirée. Reconnectez-vous.") r.etat = "demande le serveur";
    visite.note = undefined; avant = r.etat === "renvoi" ? r.detail.replace(/^vers /, "").split(/[ ?]/)[0]! : path;
    bilan.push({ path, ...r }); await range(false); await attend(300);
  }
  await range(true);
}
