import "server-only";
import { aiConfigured } from "@/lib/ai-inspect";
import { automationClient } from "@/lib/automation/deps";
import { mailConfigured } from "@/lib/mail";

/** Ce que seul le serveur sait : quels services sont branchés (oui ou non, jamais une clé). L'application PCE Gestion le demande par /api/crm/app. */
export type EtatServeur = { banque: boolean; cleAdmin: boolean; automatisation: boolean; mail: boolean; ia: boolean; origine: string };
export async function etatServeur(): Promise<EtatServeur> {
  return {
    banque: !!(process.env.QONTO_ACCESS_TOKEN || (process.env.QONTO_ORGANIZATION_SLUG && process.env.QONTO_SECRET_KEY)),
    cleAdmin: !!process.env.SUPABASE_SERVICE_ROLE_KEY, automatisation: !!process.env.AUTOMATION_SECRET, mail: mailConfigured(), ia: aiConfigured(),
    origine: process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : ""
  };
}
/** Données du mois pour la facturation automatique, lues avec le secret d'automatisation (qui ne quitte pas le serveur). */
export async function moisAutomatique(month: string): Promise<{ data: any; error: { message: string } | null }> {
  const { data, error } = await automationClient().rpc("automation_month_data", { p_secret: process.env.AUTOMATION_SECRET, p_month: month });
  return { data, error: error ? { message: error.message } : null };
}
