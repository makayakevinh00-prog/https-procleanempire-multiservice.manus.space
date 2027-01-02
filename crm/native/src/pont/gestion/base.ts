import { coffre } from "../coffre";
/**
 * Deux bases, jamais mélangées : la vraie, et la base de démonstration (données inventées) réservée aux relecteurs d'Apple.
 * Une adresse en « .invalid » ne peut appartenir à personne (RFC 2606) : elle seule ouvre la démonstration.
 * Les valeurs ci-dessous sont publiques ; la base applique les droits du compte connecté, comme pour la vraie.
 */
export type Base = { url: string; cle: string; site: string; trousseau: string };
const VRAIE: Base = { url: process.env.EXPO_PUBLIC_SUPABASE_URL!, cle: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!, site: (process.env.EXPO_PUBLIC_SITE_URL ?? "https://proclean-crm.vercel.app").replace(/\/$/, ""), trousseau: "pce_gestion" };
const DEMO: Base = {
  url: "https://lowphehkithpykiweqxb.supabase.co", site: "https://proclean-crm-git-claude-essai-complet-makayakevinh00-prog.vercel.app", trousseau: "pce_gestion_demo",
  cle: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imxvd3BoZWhraXRocHlraXdlcXhiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTQwNzg3NDAsImV4cCI6MjEwOTY1NDc0MH0.1d0VrgOCKOQmryJyPZjb0Khc7ibtItHI7GvEwm5cDGw"
};
const CHOIX = "pce_gestion_base";
let demo: boolean | null = null;
export const estAdresseDemo = (email: string) => /@[^@\s]+\.invalid$/i.test(email.trim());
export const enDemo = () => (demo ??= coffre.getItem(CHOIX) === "demo");
export const base = (): Base => (enDemo() ? DEMO : VRAIE);
/** Choisie à chaque connexion, d'après l'adresse saisie. */
export function choisitBase(email: string) { demo = estAdresseDemo(email); if (demo) coffre.setItem(CHOIX, "demo"); else coffre.removeItem(CHOIX); }
