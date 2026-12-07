import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getSettings } from "./data";
import { mailConfigured, sendMail } from "./mail";
import type { PayoutInvoice } from "./pdf-next/payout-invoice";

/** Relit la demande de virement d'un nettoyeur et ses ménages : la facture est entièrement tirée du CRM, le nettoyeur n'a rien à saisir. */
export async function loadPayoutInvoice(db: SupabaseClient, payoutId: string): Promise<PayoutInvoice | null> {
  const { data: p } = await db.from("cleaning_payouts").select("id, invoice_no, amount, status, paid_on, requested_at, created_at, cleaner_id").eq("id", payoutId).maybeSingle();
  if (!p || !(p as any).invoice_no) return null;
  const [{ data: c }, { data: jobs }] = await Promise.all([
    db.from("cleaners").select("full_name, siret, statut_pro, email, city").eq("id", (p as any).cleaner_id).maybeSingle(),
    db.from("cleaning_jobs").select("job_date, city, cleaner_amount, linen_bonus").eq("payout_id", payoutId).order("job_date")
  ]);
  if (!c) return null;
  const when = String((p as any).requested_at ?? (p as any).created_at);
  return {
    invoice_no: (p as any).invoice_no,
    date: new Date(when).toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" }),
    amount: Number((p as any).amount), status: (p as any).status, paid_on: (p as any).paid_on,
    cleaner: { name: (c as any).full_name, siret: (c as any).siret, statut: (c as any).statut_pro ?? "", email: (c as any).email, city: (c as any).city },
    lines: ((jobs ?? []) as any[]).map((j) => ({ date: String(j.job_date), city: j.city, cleaning: Number(j.cleaner_amount) - Number(j.linen_bonus ?? 0), linen: Number(j.linen_bonus ?? 0) }))
  };
}

export async function renderPayoutInvoice(db: SupabaseClient, payoutId: string): Promise<{ bytes: Uint8Array; filename: string; inv: PayoutInvoice } | null> {
  const inv = await loadPayoutInvoice(db, payoutId);
  if (!inv) return null;
  const { renderPayoutInvoicePdf } = await import("./pdf-next/render");
  const bytes = await renderPayoutInvoicePdf(inv, await getSettings(db));
  return { bytes, filename: `${inv.invoice_no}.pdf`, inv };
}

export type PayoutDelivery = { admin: boolean; qonto: boolean | null; error?: string };

/**
 * Envoie l'autofacture en PDF : à la boîte de la direction (MAIL_ADMIN) et, si QONTO_SUPPLIER_INBOX est renseignée,
 * à l'adresse de réception des factures fournisseurs de Qonto, qui la range dans « Factures fournisseurs » prête à payer.
 * Ne vire jamais d'argent : le règlement reste validé par Kevinh dans Qonto.
 */
export async function sendPayoutInvoice(db: SupabaseClient, payoutId: string): Promise<PayoutDelivery> {
  const out: PayoutDelivery = { admin: false, qonto: null };
  if (!mailConfigured()) return { ...out, error: "RESEND_API_KEY non configurée" };
  const r = await renderPayoutInvoice(db, payoutId);
  if (!r) return { ...out, error: "facture introuvable" };
  const eur = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" }).format(r.inv.amount);
  const n = r.inv.lines.length;
  const admin = await sendMail({
    to: process.env.MAIL_ADMIN ?? "contact@procleanempire.com",
    subject: `Autofacture ${r.inv.invoice_no} — ${r.inv.cleaner.name} — ${eur}`,
    text: `${r.inv.cleaner.name} (${r.inv.cleaner.siret ? `SIRET ${r.inv.cleaner.siret}` : "SIRET manquant"}) demande le virement de ${eur} pour ${n} ménage${n > 1 ? "s" : ""} validé${n > 1 ? "s" : ""}.\n\nL'autofacture ${r.inv.invoice_no} est jointe en PDF${process.env.QONTO_SUPPLIER_INBOX ? " et a été transmise à Qonto (Factures fournisseurs)" : ""}.\nPour la régler : Qonto > Factures fournisseurs, ou CRM > Nettoyeurs > Paiements. Marquez ensuite le paiement comme payé dans le CRM.\n\nService Facturation & Recouvrement — ProClean Empire`,
    attachment: { filename: r.filename, bytes: r.bytes },
    fromName: "ProClean Empire - Service facturation"
  });
  out.admin = admin.sent;
  const inbox = process.env.QONTO_SUPPLIER_INBOX?.trim();
  if (inbox) {
    const q = await sendMail({ to: inbox, subject: `Autofacture ${r.inv.invoice_no} — ${r.inv.cleaner.name}`, text: `Facture fournisseur ${r.inv.invoice_no} : ${r.inv.cleaner.name}, ${eur}.`, attachment: { filename: r.filename, bytes: r.bytes }, fromName: "ProClean Empire - Service facturation" });
    out.qonto = q.sent;
  }
  if (!admin.sent) out.error = admin.reason;
  return out;
}
