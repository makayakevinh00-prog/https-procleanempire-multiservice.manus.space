import type { SupabaseClient } from "@supabase/supabase-js";
import { stripe as realStripe, toCents } from "./stripe";
import { invoicePayUrl, MIN_ONLINE_EUR } from "./pay-link";

export interface PayInvoice {
  id: string; number: string; status: string; total_ttc: number | string; paid_amount: number | string | null; sepa_status: string | null;
  client: { id: string; name: string; email: string | null; stripe_customer_id: string | null };
}
export type PayState = "a_payer" | "payee" | "en_cours" | "indisponible";

export const remainingDue = (i: { total_ttc: number | string; paid_amount?: number | string | null }) =>
  Math.max(0, Math.round((Number(i.total_ttc) - Number(i.paid_amount ?? 0)) * 100) / 100);

export function payState(i: Pick<PayInvoice, "status" | "total_ttc" | "paid_amount" | "sepa_status">): PayState {
  if (i.status === "paye") return "payee";
  if (!["envoye", "en_retard"].includes(i.status)) return "indisponible";
  if (i.sepa_status === "en_cours") return "en_cours";
  return remainingDue(i) >= MIN_ONLINE_EUR ? "a_payer" : "indisponible";
}

/** Fiche du client chez Stripe : créée une seule fois (même clé que le mandat de prélèvement). */
export async function stripeCustomer(call: typeof realStripe, c: PayInvoice["client"], save: (id: string) => Promise<unknown>): Promise<string> {
  if (c.stripe_customer_id) return c.stripe_customer_id;
  const r = await call<{ id: string }>("POST", "/customers", { name: c.name, email: c.email ?? undefined, preferred_locales: ["fr"], metadata: { client_id: c.id } }, `client-${c.id}`);
  await save(r.id);
  return r.id;
}

/**
 * Ouvre la page de paiement Stripe pour le reste dû. Jamais deux paiements pour la même facture :
 * un paiement déjà fait ou en cours bloque, une page déjà ouverte est réutilisée, une page au mauvais montant est fermée.
 * Les moyens proposés (carte, Apple Pay, prélèvement…) sont ceux activés dans le tableau de bord Stripe.
 */
export async function openCheckout(inv: PayInvoice, d: {
  stripe: typeof realStripe; now: number; page: string;
  saveCustomer: (id: string) => Promise<unknown>;
  /** État du rapprochement d'un paiement Stripe dans le CRM, ou null s'il n'y est pas encore. */
  paymentStatus: (intent: string) => Promise<string | null>;
}): Promise<{ url: string } | { state: PayState }> {
  const state = payState(inv);
  if (state !== "a_payer") return { state };
  const cents = toCents(remainingDue(inv));
  const customer = await stripeCustomer(d.stripe, inv.client, d.saveCustomer);
  const list = await d.stripe<{ data: any[] }>("GET", "/checkout/sessions", { customer, limit: 100, expand: ["data.payment_intent"] });
  const mine = list.data.filter((s) => s.mode === "payment" && s.metadata?.invoice_id === inv.id);

  for (const s of mine.filter((x) => x.status === "complete")) {
    const pi = s.payment_intent;
    if (pi?.status === "processing") return { state: "en_cours" };
    if (pi?.status === "succeeded" && !["rapproche", "ignore"].includes((await d.paymentStatus(pi.id)) ?? "")) return { state: "en_cours" };
  }
  const nowS = Math.floor(d.now / 1000);
  const usable = mine.find((s) => s.status === "open" && s.amount_total === cents && s.url && s.expires_at > nowS + 120);
  for (const s of mine.filter((x) => x.status === "open" && x !== usable)) await d.stripe("POST", `/checkout/sessions/${s.id}/expire`);
  if (usable) return { url: usable.url };

  const metadata = { invoice_id: inv.id, invoice_number: inv.number, via: "en_ligne" };
  const created = await d.stripe<{ url: string }>("POST", "/checkout/sessions", {
    mode: "payment", customer, locale: "fr", submit_type: "pay",
    line_items: [{ quantity: 1, price_data: { currency: "eur", unit_amount: cents, product_data: { name: `Facture ${inv.number}` } } }],
    payment_intent_data: { description: `Facture ${inv.number} — ProClean Empire`, metadata }, metadata,
    success_url: `${d.page}?retour=1`, cancel_url: d.page,
    expires_at: Math.ceil(nowS / 300) * 300 + 3600
  }, `payer-${inv.id}-${cents}-${mine.length}`);
  return { url: created.url };
}

/** Interrupteur « paiement en ligne » (Paramètres). Lu à part : tant que la base n'a pas la migration 0119, c'est non. */
export async function onlinePaymentEnabled(sb: SupabaseClient): Promise<boolean> {
  const { data } = await sb.from("app_settings").select("online_payment_enabled").maybeSingle();
  if (data) return (data as any).online_payment_enabled === true;
  const t = await sb.rpc("team_settings"); // membre de l'équipe : la table est réservée au patron
  return (t.data as any)?.online_payment_enabled === true;
}

/** Liens de paiement des factures demandées (les impossibles sont absents). Ne bloque jamais un envoi d'e-mail. */
export async function payLinks(sb: SupabaseClient, ids: string[]): Promise<Record<string, string>> {
  try {
    if (!ids.length || !(await onlinePaymentEnabled(sb))) return {};
    const { data } = await sb.from("invoices").select("id, status, total_ttc, paid_amount, clients(is_reserved)").in("id", ids);
    const out: Record<string, string> = {};
    for (const i of (data ?? []) as any[]) {
      const url = invoicePayUrl({ id: i.id, status: i.status, remaining: remainingDue(i), reserved: i.clients?.is_reserved !== false, enabled: true });
      if (url) out[i.id] = url;
    }
    return out;
  } catch (e) {
    console.error("[paiement en ligne] lien non ajouté", e instanceof Error ? e.message : e);
    return {};
  }
}

/** Notification Stripe d'un paiement fait depuis la page /payer. Renvoie faux si elle ne nous concerne pas. */
export async function handleOnlinePayment(sb: SupabaseClient, event: { type: string; data: { object: any } }, call: typeof realStripe): Promise<boolean> {
  const o = event.data.object;
  if (o?.metadata?.via !== "en_ligne" || !o.metadata.invoice_id) return false;
  const invoice = o.metadata.invoice_id as string;
  const isSession = event.type.startsWith("checkout.session.");
  const pi: string | null = isSession ? (typeof o.payment_intent === "string" ? o.payment_intent : o.payment_intent?.id ?? null) : event.type.startsWith("payment_intent.") ? o.id : null;
  if (!pi) return true;
  const paid = event.type === "payment_intent.succeeded" || (isSession && o.payment_status === "paid" && ["checkout.session.completed", "checkout.session.async_payment_succeeded"].includes(event.type));
  if (paid) {
    const { error } = await sb.rpc("record_online_payment", { p_invoice_id: invoice, p_intent: pi, p_amount: Number(isSession ? o.amount_total : o.amount_received ?? o.amount) / 100 });
    if (error) throw new Error(error.message);
  } else if (event.type === "checkout.session.completed") {
    // Moyen de paiement lent (prélèvement) : la banque confirme sous quelques jours. On relit l'état réel, car les notifications peuvent arriver en désordre.
    const live = await call<{ status: string }>("GET", `/payment_intents/${pi}`);
    if (live.status === "processing") {
      const { error } = await sb.from("invoices").update({ stripe_payment_intent_id: pi, sepa_status: "en_cours", sepa_failure: null, sepa_requested_at: new Date().toISOString() }).eq("id", invoice).in("status", ["envoye", "en_retard"]);
      if (error) throw new Error(error.message);
    }
  } else if (event.type === "payment_intent.payment_failed" || event.type === "checkout.session.async_payment_failed") {
    // Une carte refusée pendant la saisie n'est pas un rejet : seul un paiement annoncé « en cours » peut devenir « rejeté ».
    const { error } = await sb.from("invoices").update({ sepa_status: "rejete", sepa_failure: String(o.last_payment_error?.message ?? "Paiement en ligne refusé par la banque du client").slice(0, 300) })
      .eq("id", invoice).eq("stripe_payment_intent_id", pi).eq("sepa_status", "en_cours");
    if (error) throw new Error(error.message);
  }
  return true;
}
