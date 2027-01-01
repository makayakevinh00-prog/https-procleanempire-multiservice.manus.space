import { beforeEach, describe, expect, it } from "vitest";
import { invoicePayUrl, payToken, readPayToken } from "@/lib/pay-link";
import { handleOnlinePayment, openCheckout, payState, type PayInvoice } from "@/lib/online-payment";
import { invoiceEmail, reminderEmail } from "@/lib/mail-templates";
import { batchEmail } from "@/lib/invoice-batch";
import { isStripePayout } from "@/lib/qonto";

const ID = "0f8fad5b-d9cb-469f-a165-70867728950e";
const NOW = Date.parse("2027-01-04T10:00:00Z");
const inv = (o: Partial<PayInvoice> = {}): PayInvoice => ({ id: ID, number: "F-1", status: "envoye", total_ttc: 120, paid_amount: 0, sepa_status: null, client: { id: "c1", name: "SEA", email: "a@b.fr", stripe_customer_id: "cus_1" }, ...o });

function fakeStripe(sessions: any[] = []) {
  const calls: { method: string; path: string; body?: any; key?: string }[] = [];
  const call = async (method: string, path: string, body?: any, key?: string) => {
    calls.push({ method, path, body, key });
    if (path === "/customers") return { id: "cus_new" };
    if (method === "GET") return { data: sessions };
    if (path.endsWith("/expire")) return {};
    return { url: "https://checkout.stripe.com/new" };
  };
  return { call: call as any, calls, created: () => calls.filter((c) => c.path === "/checkout/sessions" && c.method === "POST") };
}
const session = (o: any = {}) => ({ id: "cs_1", mode: "payment", status: "open", amount_total: 12000, expires_at: NOW / 1000 + 1800, url: "https://checkout.stripe.com/old", metadata: { invoice_id: ID }, payment_intent: null, ...o });
const deps = (s: ReturnType<typeof fakeStripe>, recorded: Record<string, string> = {}) => ({ stripe: s.call, now: NOW, page: "https://crm/payer/t", saveCustomer: async () => {}, paymentStatus: async (pi: string) => recorded[pi] ?? null });

describe("lien de paiement", () => {
  it("retrouve la facture, refuse un lien modifié ou signé avec une autre clé", () => {
    const t = payToken(ID, "secret");
    expect(readPayToken(t, "secret")).toBe(ID);
    expect(readPayToken(t, "autre")).toBeNull();
    for (let i = 0; i < t.length - 1; i += 7) expect(readPayToken(t.slice(0, i) + (t[i] === "A" ? "B" : "A") + t.slice(i + 1), "secret")).toBeNull();
    for (const x of ["", "x", ID, t + "a"]) expect(readPayToken(x, "secret")).toBeNull();
  });
  it("n'est donné que si le service est actif, la facture à payer et le contact non réservé", () => {
    const base = { id: ID, status: "envoye", remaining: 120, reserved: false, enabled: true, stripe: true, secret: "s" };
    expect(invoicePayUrl(base)).toContain("/payer/");
    for (const o of [{ enabled: false }, { stripe: false }, { secret: undefined }, { reserved: true }, { status: "paye" }, { status: "brouillon" }, { remaining: 0.3 }]) expect(invoicePayUrl({ ...base, ...o })).toBeNull();
  });
});

describe("état de la facture pour le client", () => {
  it("distingue à payer, payée, en cours et indisponible", () => {
    expect(payState(inv())).toBe("a_payer");
    expect(payState(inv({ status: "en_retard", paid_amount: 20 }))).toBe("a_payer");
    expect(payState(inv({ status: "paye" }))).toBe("payee");
    expect(payState(inv({ sepa_status: "en_cours" }))).toBe("en_cours");
    for (const status of ["brouillon", "annule"]) expect(payState(inv({ status }))).toBe("indisponible");
  });
});

describe("ouverture du paiement", () => {
  let s: ReturnType<typeof fakeStripe>;
  beforeEach(() => { s = fakeStripe(); });
  it("demande exactement le reste dû, calculé par le serveur", async () => {
    expect(await openCheckout(inv({ paid_amount: 20.1 }), deps(s))).toEqual({ url: "https://checkout.stripe.com/new" });
    const c = s.created()[0]!;
    expect(c.body.line_items[0].price_data).toMatchObject({ currency: "eur", unit_amount: 9990 });
    expect(c.body.payment_intent_data.metadata).toMatchObject({ invoice_id: ID, via: "en_ligne" });
    expect(c.body).not.toHaveProperty("payment_method_types");
    expect(c.body.expires_at - NOW / 1000).toBeGreaterThanOrEqual(1800);
    expect(c.key).toBeTruthy();
  });
  it("crée la fiche Stripe du client si besoin et la garde", async () => {
    let saved = "";
    await openCheckout(inv({ client: { id: "c1", name: "SEA", email: null, stripe_customer_id: null } }), { ...deps(s), saveCustomer: async (x) => { saved = x; } });
    expect(saved).toBe("cus_new");
    expect(s.created()[0]!.body.customer).toBe("cus_new");
  });
  it("deux clics : la même page de paiement est rouverte", async () => {
    s = fakeStripe([session()]);
    expect(await openCheckout(inv(), deps(s))).toEqual({ url: "https://checkout.stripe.com/old" });
    expect(s.created()).toHaveLength(0);
  });
  it("montant changé : l'ancienne page est fermée avant d'en ouvrir une autre", async () => {
    s = fakeStripe([session({ amount_total: 9000 })]);
    await openCheckout(inv(), deps(s));
    expect(s.calls.map((c) => c.path)).toEqual(["/checkout/sessions", "/checkout/sessions/cs_1/expire", "/checkout/sessions"]);
  });
  it("déjà payé ou en cours chez Stripe : aucun second paiement possible", async () => {
    for (const status of ["succeeded", "processing"]) {
      s = fakeStripe([session({ status: "complete", payment_intent: { id: "pi_1", status } })]);
      expect(await openCheckout(inv(), deps(s))).toEqual({ state: "en_cours" });
      expect(s.created()).toHaveLength(0);
    }
    s = fakeStripe([session({ status: "complete", payment_intent: { id: "pi_1", status: "succeeded" } })]);
    expect(await openCheckout(inv(), deps(s, { pi_1: "propose" }))).toEqual({ state: "en_cours" });
  });
  it("un ancien paiement rattaché ou écarté par le patron n'empêche pas de payer le solde", async () => {
    for (const st of ["rapproche", "ignore"]) {
      s = fakeStripe([session({ status: "complete", payment_intent: { id: "pi_1", status: "succeeded" } })]);
      expect(await openCheckout(inv({ paid_amount: 50 }), deps(s, { pi_1: st }))).toHaveProperty("url");
    }
  });
  it("un prélèvement refusé laisse payer à nouveau", async () => {
    s = fakeStripe([session({ status: "complete", payment_intent: { id: "pi_1", status: "requires_payment_method" } })]);
    expect(await openCheckout(inv(), deps(s))).toHaveProperty("url");
  });
  it("ignore les pages de paiement d'une autre facture", async () => {
    s = fakeStripe([session({ metadata: { invoice_id: "autre" } })]);
    await openCheckout(inv(), deps(s));
    expect(s.created()).toHaveLength(1);
  });
  it("facture payée ou annulée : rien n'est demandé à Stripe", async () => {
    expect(await openCheckout(inv({ status: "paye" }), deps(s))).toEqual({ state: "payee" });
    expect(await openCheckout(inv({ status: "annule" }), deps(s))).toEqual({ state: "indisponible" });
    expect(s.calls).toHaveLength(0);
  });
});

describe("e-mails", () => {
  const url = "https://crm/payer/abc";
  it("le lien n'apparaît que s'il est fourni", () => {
    const a = { company: "PCE", number: "F-1", totalTtc: "120 €", iban: "FR76" };
    expect(invoiceEmail({ ...a, payUrl: url }).text).toContain(url);
    expect(invoiceEmail({ ...a, payUrl: url }).text).toContain("FR76");
    expect(invoiceEmail(a).text).not.toContain("en ligne");
    const b = { id: ID, number: "F-1", total_ttc: 120, paid_amount: 0, due_date: "2027-01-30", status: "envoye" };
    expect(batchEmail([{ ...b, pay_url: url }], "S").text).toContain(url);
    expect(batchEmail([b], "S").text).not.toContain("en ligne");
  });
  it("relance avec frais : pas de lien, car il ne demanderait que la facture", () => {
    const a = { company: "PCE", number: "F-1", totalTtc: "120 €", dueDate: "01/01/2027", professional: true, payUrl: url };
    expect(reminderEmail({ ...a, level: 1 }).text).toContain(url);
    expect(reminderEmail({ ...a, level: 3 }).text).not.toContain(url);
    expect(reminderEmail({ ...a, level: 3, professional: false }).text).toContain(url);
  });
});

describe("versement Stripe à la banque", () => {
  const t = { transaction_id: "t", amount: 1, currency: "EUR", side: "credit", status: "completed", label: "STRIPE", reference: null, settled_at: null, emitted_at: null };
  it("est reconnu, sans confondre un client", () => {
    expect(isStripePayout(t)).toBe(true);
    expect(isStripePayout({ ...t, label: "Stripe Payments Europe" })).toBe(true);
    expect(isStripePayout({ ...t, label: "Stripes et Cie" })).toBe(false);
    expect(isStripePayout({ ...t, label: "SEA", reference: "facture stripe" })).toBe(false);
  });
});

describe("notifications de Stripe", () => {
  /** Faux client de base : note chaque écriture et ses conditions. */
  function base() {
    const writes: any[] = [];
    const sb: any = {
      rpc: async (name: string, args: any) => { writes.push({ name, args }); return { error: null }; },
      from: () => ({ update: (values: any) => { const w: any = { values, where: {} }; writes.push(w); const c: any = { eq: (k: string, v: any) => { w.where[k] = v; return c; }, in: (k: string, v: any) => { w.where[k] = v; return c; }, then: (f: any) => f({ error: null }) }; return c; } })
    };
    return { sb, writes };
  }
  const meta = { invoice_id: ID, via: "en_ligne" };
  const run = async (type: string, object: any, live = "processing") => { const b = base(); const r = await handleOnlinePayment(b.sb, { type, data: { object } }, (async () => ({ status: live })) as any); return { r, writes: b.writes }; };

  it("laisse passer ce qui ne vient pas du lien (prélèvement du patron, mandat…)", async () => {
    expect(await run("payment_intent.succeeded", { id: "pi", metadata: { invoice_id: ID } })).toEqual({ r: false, writes: [] });
  });
  it("paiement réussi : enregistré par l'une ou l'autre des deux notifications, avec la même référence", async () => {
    const expected = { name: "record_online_payment", args: { p_invoice_id: ID, p_intent: "pi_1", p_amount: 120 } };
    expect((await run("payment_intent.succeeded", { id: "pi_1", amount_received: 12000, metadata: meta })).writes).toEqual([expected]);
    expect((await run("checkout.session.completed", { id: "cs", payment_intent: "pi_1", payment_status: "paid", amount_total: 12000, metadata: meta })).writes).toEqual([expected]);
    expect((await run("checkout.session.async_payment_succeeded", { id: "cs", payment_intent: "pi_1", payment_status: "paid", amount_total: 12000, metadata: meta })).writes).toEqual([expected]);
  });
  it("prélèvement lancé : facture « en cours », jamais « payée »", async () => {
    const { writes } = await run("checkout.session.completed", { id: "cs", payment_intent: "pi_1", payment_status: "unpaid", amount_total: 12000, metadata: meta });
    expect(writes).toHaveLength(1);
    expect(writes[0].values).toMatchObject({ sepa_status: "en_cours", stripe_payment_intent_id: "pi_1" });
    expect((await run("checkout.session.completed", { payment_intent: "pi_1", payment_status: "unpaid", metadata: meta }, "requires_payment_method")).writes).toEqual([]);
  });
  it("carte refusée pendant la saisie : ne touche qu'un paiement déjà annoncé en cours", async () => {
    const { writes } = await run("payment_intent.payment_failed", { id: "pi_1", metadata: meta, last_payment_error: { message: "refus" } });
    expect(writes[0].where).toEqual({ id: ID, stripe_payment_intent_id: "pi_1", sepa_status: "en_cours" });
  });
  it("page abandonnée : rien à faire", async () => {
    expect((await run("checkout.session.expired", { id: "cs", payment_intent: null, payment_status: "unpaid", metadata: meta })).writes).toEqual([]);
  });
});
