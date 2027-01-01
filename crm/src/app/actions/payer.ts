"use server";

import { redirect } from "next/navigation";
import { createAdmin } from "@/lib/supabase/server";
import { stripe } from "@/lib/stripe";
import { readPayToken, siteUrl } from "@/lib/pay-link";
import { onlinePaymentEnabled, openCheckout, type PayInvoice } from "@/lib/online-payment";

/** Bouton « Payer » de la page publique : le montant vient toujours de la base, jamais de la page. */
export async function payInvoiceAction(token: string) {
  const back = `/payer/${encodeURIComponent(token)}`;
  let to = `${back}?erreur=1`;
  try {
    const id = readPayToken(token, process.env.AUTOMATION_SECRET ?? "");
    const sb = id ? createAdmin() : null; // lien invalide : la base n'est même pas ouverte
    if (sb && (await onlinePaymentEnabled(sb))) {
      const { data } = await sb.from("invoices").select("id, number, status, total_ttc, paid_amount, sepa_status, client:clients(id, name, email, stripe_customer_id)").eq("id", id).maybeSingle();
      if (data) {
        const inv = data as unknown as PayInvoice;
        const r = await openCheckout(inv, {
          stripe, now: Date.now(), page: `${siteUrl()}${back}`,
          saveCustomer: async (customer) => sb.from("clients").update({ stripe_customer_id: customer }).eq("id", inv.client.id),
          paymentStatus: async (pi) => {
            const p = await sb.from("payments").select("match_status").eq("source", "stripe").eq("reference", pi).maybeSingle();
            if (p.error) throw new Error(p.error.message);
            return (p.data as any)?.match_status ?? null;
          }
        });
        to = "url" in r ? r.url : r.state === "en_cours" ? `${back}?retour=1` : back;
      }
    }
  } catch (e) {
    console.error("[payer]", e instanceof Error ? e.message : e);
  }
  redirect(to);
}
