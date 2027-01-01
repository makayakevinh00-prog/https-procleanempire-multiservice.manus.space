import { appelle } from "../actions";
import { createClient } from "./supabase";

/** Paiement en ligne éteint dans les réglages : inutile de faire attendre la page pour un lien qui n'existera pas. */
let etat: { eteint: boolean; le: number } | null = null;
async function eteint() {
  if (etat && Date.now() - etat.le < 60_000) return etat.eteint;
  const { data } = await createClient().from("app_settings").select("online_payment_enabled").limit(1).maybeSingle();
  etat = { eteint: data?.online_payment_enabled === false, le: Date.now() };
  return etat.eteint;
}
/** Le lien de paiement est signé par le site : l'application le lui demande. */
export async function payLinks(_sb: unknown, ids: string[]): Promise<Record<string, string>> {
  if (!ids.length || (await eteint())) return {};
  const r = await appelle("payLinks", [ids]);
  return r && !r.__panne && typeof r === "object" ? r : {};
}
