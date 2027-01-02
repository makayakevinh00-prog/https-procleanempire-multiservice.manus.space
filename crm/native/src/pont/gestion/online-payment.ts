import { appelle } from "../actions";
import { base } from "./base";
import { createClient } from "./supabase";

/** Paiement en ligne éteint dans les réglages : inutile de faire attendre la page pour un lien qui n'existera pas. */
let etat: { eteint: boolean; le: number; site: string } | null = null;
async function eteint() {
  if (etat && etat.site === base().site && Date.now() - etat.le < 60_000) return etat.eteint;
  const { data } = await createClient().from("app_settings").select("online_payment_enabled").limit(1).maybeSingle();
  etat = { eteint: data?.online_payment_enabled === false, le: Date.now(), site: base().site };
  return etat.eteint;
}
/** Le lien de paiement est signé par le site : l'application le lui demande. */
export async function payLinks(_sb: unknown, ids: string[]): Promise<Record<string, string>> {
  if (!ids.length || (await eteint())) return {};
  const r = await appelle("payLinks", [ids]);
  return r && !r.__panne && typeof r === "object" ? r : {};
}
/** Interrupteur « paiement en ligne » : même lecture que le site. */
export async function onlinePaymentEnabled(sb: { from: any; rpc: any }): Promise<boolean> {
  const { data } = await sb.from("app_settings").select("online_payment_enabled").maybeSingle();
  if (data) return data.online_payment_enabled === true;
  return (await sb.rpc("team_settings")).data?.online_payment_enabled === true;
}
