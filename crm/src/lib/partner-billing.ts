import "server-only";
import { headers } from "next/headers";
import { agentClient } from "@/lib/agent";
import { PLANS, type Plan } from "@/lib/plans";
import { stripe, StripeError } from "@/lib/stripe";

export { PLANS, planOf, prix, REMISE_ANNUELLE, type Plan } from "@/lib/plans";

/**
 * Abonnement des conciergeries et propriétaires : 1 mois d'essai activé depuis l'espace, puis 99 € TTC par mois, ou l'année réglée en une fois.
 * Le prix est débité par Stripe (repéré par sa « clé de recherche »). Il doit être égal à celui affiché ici : sinon, aucun paiement ne s'ouvre.
 */
export const TRIAL_DAYS = 30;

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

/** Jours d'essai accordés avec la carte : 30 pour un compte neuf, le reste d'un essai déjà commencé (1 au minimum), 0 si l'essai a déjà servi. */
export function trialDays(b: Pick<Billing, "customer_id" | "trial_ends_at">, now = Date.now()): number {
  if (b.customer_id) return 0;
  if (!b.trial_ends_at) return TRIAL_DAYS;
  const reste = new Date(b.trial_ends_at).getTime() - now;
  return reste > 0 ? Math.min(TRIAL_DAYS, Math.ceil(reste / 86_400_000)) : 0;
}

/** Paramètres de la page de paiement Stripe. La carte est demandée tout de suite, le premier prélèvement part à la fin de l'essai. */
export function checkoutBody(o: {
  priceId: string;
  clientId: string;
  email: string | null;
  customerId: string | null;
  trialDays: number;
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
      ...(o.trialDays > 0 ? { trial_period_days: o.trialDays } : {}),
      metadata: meta,
    },
  };
}

type StripePrice = {
  id: string;
  unit_amount?: number | null;
  currency?: string;
  recurring?: { interval?: string; interval_count?: number } | null;
};
/** Le prix Stripe est-il exactement celui que la page annonce ? */
export const priceMatches = (p: StripePrice, plan: Plan): boolean =>
  p.unit_amount === Math.round(PLANS[plan].euros * 100) &&
  p.currency === "eur" &&
  p.recurring?.interval === PLANS[plan].interval &&
  (p.recurring?.interval_count ?? 1) === 1;

export async function partnerPriceId(plan: Plan): Promise<string> {
  const r = await stripe<{ data: StripePrice[] }>("GET", "/prices", {
    lookup_keys: [PLANS[plan].lookup],
    active: true,
    limit: 1,
  });
  const p = r.data?.[0];
  if (!p)
    throw new StripeError(
      "Le tarif de l'abonnement n'est pas encore créé dans Stripe.",
    );
  if (!priceMatches(p, plan))
    throw new StripeError(
      "Le tarif de l'abonnement dans Stripe ne correspond pas à celui affiché.",
    );
  return p.id;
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

/** Adresse de la page de paiement (1 mois d'essai, puis la formule choisie). Renvoie null si le compte n'a rien à payer. */
export async function createPartnerCheckout(
  token: string,
  billing: Billing,
  plan: Plan,
): Promise<string | null> {
  const essaiSansCarte = billing.status === "essai" && !billing.has_customer;
  if (billing.can_use && !essaiSansCarte) return null;
  const origin = siteOrigin();
  const priceId = await partnerPriceId(plan);
  const s = await stripe<{ url?: string }>(
    "POST",
    "/checkout/sessions",
    checkoutBody({
      priceId,
      clientId: billing.client_id,
      email: billing.email,
      customerId: billing.customer_id,
      trialDays: trialDays(billing),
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
