"use server";

import { redirect } from "next/navigation";
import { isToken } from "@/lib/agent";
import {
  createPartnerCheckout,
  createPartnerPortal,
  partnerBilling,
} from "@/lib/partner-billing";

const back = (token: string, msg: string): never =>
  redirect(`/partenaire/${token}?abo_error=${encodeURIComponent(msg)}`);

/** Démarre l'essai (ou reprend l'abonnement) : envoie vers la page de paiement sécurisée de Stripe. */
export async function partnerCheckoutAction(token: string) {
  if (!isToken(token)) redirect("/connexion");
  let url: string | null = null;
  try {
    const b = await partnerBilling(token);
    if (!b) return back(token, "Compte introuvable.");
    url = await createPartnerCheckout(token, b);
  } catch (e) {
    console.error(
      "[abonnement] page de paiement",
      e instanceof Error ? e.message : e,
    );
    return back(
      token,
      "Le paiement n'est pas disponible pour le moment. Réessayez dans quelques minutes ou écrivez-nous.",
    );
  }
  redirect(url ?? `/partenaire/${token}`);
}

/** Ouvre l'espace Stripe pour changer de carte, voir les factures ou résilier. */
export async function partnerPortalAction(token: string) {
  if (!isToken(token)) redirect("/connexion");
  let url: string | null = null;
  try {
    const b = await partnerBilling(token);
    if (!b) return back(token, "Compte introuvable.");
    url = await createPartnerPortal(token, b);
  } catch (e) {
    console.error(
      "[abonnement] espace de gestion",
      e instanceof Error ? e.message : e,
    );
    return back(
      token,
      "L'espace de gestion n'est pas disponible pour le moment. Écrivez-nous.",
    );
  }
  redirect(url ?? `/partenaire/${token}`);
}
