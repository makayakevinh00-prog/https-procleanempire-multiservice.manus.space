import { describe, expect, it, vi } from "vitest";

vi.mock("next/headers", () => ({ headers: () => new Map<string, string>() }));
vi.mock("@/lib/agent", () => ({ agentClient: () => ({}) }));

import {
  checkoutBody,
  periodEnd,
  PLANS,
  planOf,
  prix,
  priceMatches,
  statusFromStripe,
  trialDays,
  trialEnd,
} from "@/lib/partner-billing";

const base = {
  priceId: "price_1",
  clientId: "c-1",
  email: "a@b.fr",
  customerId: null as string | null,
  trialDays: 30,
  successUrl: "https://x/ok",
  cancelUrl: "https://x/no",
};

describe("checkoutBody", () => {
  it("offre 1 mois d'essai avec carte demandée au départ", () => {
    const b = checkoutBody(base);
    expect(b.mode).toBe("subscription");
    expect(b.payment_method_collection).toBe("always");
    expect(b.subscription_data.trial_period_days).toBe(30);
    expect(b).toHaveProperty("customer_email", "a@b.fr");
    expect(b.subscription_data.metadata.client_id).toBe("c-1");
  });
  it("n'offre pas un second essai à un compte déjà client Stripe", () => {
    const b = checkoutBody({ ...base, customerId: "cus_1", trialDays: 0 });
    expect(b.subscription_data).not.toHaveProperty("trial_period_days");
    expect(b).toHaveProperty("customer", "cus_1");
    expect(b).not.toHaveProperty("customer_email");
  });
});

describe("trialDays", () => {
  const now = Date.parse("2027-01-10T12:00:00Z"), j = (d: string) => trialDays({ customer_id: null, trial_ends_at: d }, now);
  it("30 jours pour un compte neuf, aucun pour un compte déjà client", () => {
    expect(trialDays({ customer_id: null, trial_ends_at: null }, now)).toBe(30);
    expect(trialDays({ customer_id: "cus_1", trial_ends_at: null }, now)).toBe(0);
  });
  it("carte ajoutée en cours d'essai : on garde le reste, jamais un second mois", () => {
    expect(j("2027-01-20T12:00:00Z")).toBe(10);
    expect(j("2027-01-10T13:00:00Z")).toBe(1);
    expect(j("2027-01-09T12:00:00Z")).toBe(0);
  });
});

describe("formules", () => {
  it("tout ce qui n'est pas « annuel » est mensuel", () => {
    expect([planOf("annuel"), planOf("mensuel"), planOf(null), planOf("ANNUEL")]).toEqual(["annuel", "mensuel", "mensuel", "mensuel"]);
  });
  it("l'année coûte douze mois moins 15 %", () => {
    expect(PLANS.annuel.euros).toBe(1009.8);
    expect([prix(PLANS.mensuel.euros), prix(PLANS.annuel.euros)].map((x) => x.replace(/\s/g, " "))).toEqual(["99 €", "1 009,80 €"]);
  });
  it("refuse un prix Stripe différent de celui affiché", () => {
    const an = { id: "p", unit_amount: 100_980, currency: "eur", recurring: { interval: "year", interval_count: 1 } };
    expect(priceMatches(an, "annuel")).toBe(true);
    expect(priceMatches(an, "mensuel")).toBe(false);
    expect(priceMatches({ ...an, unit_amount: 118_800 }, "annuel")).toBe(false); // prix sans la remise : refusé
    expect(priceMatches({ ...an, currency: "usd" }, "annuel")).toBe(false);
    expect(priceMatches({ ...an, recurring: null }, "annuel")).toBe(false);
    expect(priceMatches({ id: "m", unit_amount: 9_900, currency: "eur", recurring: { interval: "month" } }, "mensuel")).toBe(true);
  });
});

describe("statusFromStripe", () => {
  it.each([
    ["trialing", "essai"],
    ["active", "actif"],
    ["past_due", "impaye"],
    ["unpaid", "impaye"],
    ["canceled", "annule"],
    ["incomplete_expired", "annule"],
  ])("%s → %s", (s, e) => expect(statusFromStripe(s)).toBe(e));
  it("ignore un état inconnu", () =>
    expect(statusFromStripe("paused")).toBeNull());
});

describe("dates Stripe", () => {
  it("lit la fin de période sur l'abonnement ou sur sa première ligne", () => {
    expect(periodEnd({ current_period_end: 1_800_000_000 })).toBe(
      new Date(1_800_000_000_000).toISOString(),
    );
    expect(
      periodEnd({ items: { data: [{ current_period_end: 1_800_000_000 }] } }),
    ).toBe(new Date(1_800_000_000_000).toISOString());
    expect(periodEnd({})).toBeNull();
  });
  it("lit la fin d'essai", () => {
    expect(trialEnd({ trial_end: 1_800_000_000 })).toBe(
      new Date(1_800_000_000_000).toISOString(),
    );
    expect(trialEnd({ trial_end: null })).toBeNull();
  });
});
