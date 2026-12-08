import "server-only";
import { headers } from "next/headers";
import { agentClient } from "@/lib/agent";
import { stripe, StripeError } from "@/lib/stripe";

/**
 * Abonnement des conciergeries et propriétaires : 7 jours d'essai avec carte, puis 99 € TTC par mois.
 * Le tarif vit dans Stripe (prix repéré par sa « clé de recherche ») : on peut le changer sans toucher au code.
 */
export const PRICE_LOOKUP = "proclean_partner_monthly";
export const TRIAL_DAYS = 7;

export type Billing = {
  client_id: string;
  name: string;
  email: string | null;
  kind: "conciergerie" | "proprietaire";
  managed: boolean;
  status:
    | "offert"
    | "aucun"
    | "essai"
    | "actif"
    | "impaye"
    | "annule"
    | "inclus";
  can_use: boolean;
  trial_ends_at: string | null;
  current_period_end: string | null;
  has_customer: boolean;
  customer_id: string | null;
};

/** État Stripe de l'abonnement → état du compte. Un état inconnu ne change rien (null). */
export function statusFromStripe(
  s: string,
): "essai" | "actif" | "impaye" | "annule" | null {
  switch (s) {
    case "trialing":
      return "essai";
    case "active":
      return "actif";
    case "past_due":
    case "unpaid":
    case "incomplete":
      return "impaye";
    case "canceled":
    case "incomplete_expired":
      return "annule";
    default:
      return null;
  }
}

/** Date de fin de période : champ de l'abonnement, ou de sa première ligne selon la version de l'API Stripe. Secondes → date ISO. */
export function periodEnd(sub: any): string | null {
  const t = Number(
    sub?.current_period_end ?? sub?.items?.data?.[0]?.current_period_end,
  );
  return Number.isFinite(t) && t > 0 ? new Date(t * 1000).toISOString() : null;
}
export const trialEnd = (sub: any): string | null =>
  Number(sub?.trial_end) > 0
    ? new Date(Number(sub.trial_end) * 1000).toISOString()
    : null;

/** Paramètres de la page de paiement Stripe. L'essai n'est offert qu'une fois : un compte qui a déjà été client Stripe repart sans essai. */
export function checkoutBody(o: {
  priceId: string;
  clientId: string;
  email: string | null;
  customerId: string | null;
  successUrl: string;
  cancelUrl: string;
}) {
  const meta = { kind: "partner_subscription", client_id: o.clientId };
  return {
    mode: "subscription",
    locale: "fr",
    billing_address_collection: "auto",
    payment_method_collection: "always",
    line_items: [{ price: o.priceId, quantity: 1 }],
    ...(o.customerId
      ? { customer: o.customerId }
      : o.email
        ? { customer_email: o.email }
        : {}),
    client_reference_id: o.clientId,
    success_url: o.successUrl,
    cancel_url: o.cancelUrl,
    metadata: meta,
    subscription_data: {
      ...(o.customerId ? {} : { trial_period_days: TRIAL_DAYS }),
      metadata: meta,
    },
  };
}

export async function partnerPriceId(): Promise<string> {
  const r = await stripe<{ data: { id: string }[] }>("GET", "/prices", {
    lookup_keys: [PRICE_LOOKUP],
    active: true,
    limit: 1,
  });
  const id = r.data?.[0]?.id;
  if (!id)
    throw new StripeError(
      "Le tarif de l'abonnement n'est pas encore créé dans Stripe.",
    );
  return id;
}

export function siteOrigin(): string {
  const h = headers();
  const host =
    h.get("x-forwarded-host") ?? h.get("host") ?? "proclean-crm.vercel.app";
  return `${h.get("x-forwarded-proto") ?? "https"}://${host}`;
}

export async function partnerBilling(token: string): Promise<Billing | null> {
  const { data, error } = await agentClient().rpc("partner_billing", {
    p_secret: token,
  });
  return error || !data ? null : (data as Billing);
}

/** Adresse de la page de paiement (essai de 7 jours puis 99 € TTC/mois). Renvoie null si le compte n'a rien à payer. */
export async function createPartnerCheckout(
  token: string,
  billing: Billing,
): Promise<string | null> {
  if (billing.can_use && billing.status !== "aucun") return null;
  const origin = siteOrigin();
  const priceId = await partnerPriceId();
  const s = await stripe<{ url?: string }>(
    "POST",
    "/checkout/sessions",
    checkoutBody({
      priceId,
      clientId: billing.client_id,
      email: billing.email,
      customerId: billing.customer_id,
      successUrl: `${origin}/partenaire/${token}?abo=ok`,
      cancelUrl: `${origin}/partenaire/${token}`,
    }),
  );
  return s.url ?? null;
}

/** Espace Stripe où le client change sa carte, télécharge ses factures ou résilie. */
export async function createPartnerPortal(
  token: string,
  billing: Billing,
): Promise<string | null> {
  if (!billing.customer_id) return null;
  const s = await stripe<{ url?: string }>("POST", "/billing_portal/sessions", {
    customer: billing.customer_id,
    return_url: `${siteOrigin()}/partenaire/${token}`,
  });
  return s.url ?? null;
}
