import "server-only";
import { createClient } from "@/lib/supabase/server";
import { getSettings, num } from "@/lib/data";
import { buildPdf } from "@/lib/pdf/load";
import { buildReportPdf } from "@/lib/pdf/report-load";
import { sendMail } from "@/lib/mail";
import { logEmail } from "@/lib/email-log";
import { quoteEmail, reportEmail, listFr, payLine } from "@/lib/mail-templates";
import { payLinks } from "@/lib/online-payment";
import { createSignatureRequest } from "@/lib/signature-server";
import { isLargeAmount } from "@/lib/domain/billing";
import { sentJustNow } from "@/lib/send-guard";
import { senderName, signatureLines } from "@/lib/mail-identity";
import { formatDate, formatEUR } from "@/lib/utils";

/**
 * Envoi d'un document au client (devis, facture émise, compte rendu d'intervention).
 * Un seul code pour le bouton de la fiche, le bouton de la liste et la validation d'une proposition d'agent.
 * L'appelant a déjà vérifié que c'est le patron qui agit ; ces fonctions ne redirigent jamais : elles disent ce qui s'est passé.
 */
export type SendResult = { ok: boolean; message: string };
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const fail = (message: string): SendResult => ({ ok: false, message });
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const uuids = (list: unknown[]) => [
  ...new Set(list.map(String).filter((x) => UUID.test(x))),
];

/** Devis du même client que le nouveau devis remplace : ils passent en « expiré », gardent la trace du remplaçant et leur lien de signature est annulé. */
export async function markQuotesReplaced(
  newId: string,
  clientId: string,
  oldIds: string[],
): Promise<string[]> {
  const ids = uuids(oldIds).filter((x) => x !== newId);
  if (!ids.length) return [];
  const sb = createClient();
  const { data } = await sb
    .from("quotes")
    .update({ status: "expire", replaced_by: newId })
    .in("id", ids)
    .eq("client_id", clientId)
    .in("status", ["brouillon", "envoye"])
    .is("invoice_id", null)
    .select("id, number");
  const done = (data ?? []) as { id: string; number: string }[];
  if (done.length)
    await sb
      .from("signature_requests")
      .update({ status: "annule" })
      .in(
        "quote_id",
        done.map((d) => d.id),
      )
      .eq("status", "en_attente");
  return done.map((d) => d.number);
}

export async function sendQuoteCore(
  id: string,
  o: {
    to?: string | null;
    ackReserved?: boolean;
    ackLarge?: boolean;
    replaces?: string[];
    intro?: string | null;
  },
): Promise<SendResult> {
  const sb = createClient();
  const { data: q } = await sb
    .from("quotes")
    .select("*, clients(name, email, is_reserved)")
    .eq("id", id)
    .maybeSingle();
  if (!q) return fail("Devis introuvable.");
  if (q.invoice_id)
    return fail(
      `Le devis ${q.number} est déjà facturé : il ne se renvoie plus.`,
    );
  if (q.status === "refuse" || q.status === "expire")
    return fail(
      `Le devis ${q.number} est ${q.status === "refuse" ? "refusé" : "expiré"} : créez-en un nouveau.`,
    );
  const settings = await getSettings(sb);
  if (q.clients.is_reserved && !o.ackReserved)
    return fail(
      `Contact réservé (${q.clients.name}) : confirmation explicite du patron requise.`,
    );
  if (isLargeAmount(num(q.total_ht), settings) && !o.ackLarge)
    return fail(
      `Montant ${formatEUR(q.total_ht)} HT au-dessus du seuil d'alerte : confirmation requise.`,
    );
  const to = (o.to ?? "").trim() || q.clients.email;
  if (!to || !EMAIL.test(to))
    return fail("Adresse e-mail du destinataire manquante ou invalide.");
  // Double clic ou page relancée : le client ne reçoit pas deux fois le même devis.
  if (sentJustNow(q.sent_at, null, [to]))
    return {
      ok: true,
      message: `Devis ${q.number} déjà envoyé il y a moins de deux minutes : pas de second envoi.`,
    };

  // Devis remplacés : seuls ceux du même client, encore ouverts, sont retenus (les autres sont ignorés sans bruit).
  const wanted = uuids(o.replaces ?? []).filter((x) => x !== id);
  const { data: olds } = wanted.length
    ? await sb
        .from("quotes")
        .select("id, number")
        .in("id", wanted)
        .eq("client_id", q.client_id)
        .in("status", ["brouillon", "envoye"])
        .is("invoice_id", null)
    : { data: [] as any[] };
  const oldNumbers = ((olds ?? []) as any[]).map((x) => x.number as string);

  const pdf = await buildPdf("devis", id, { sent: true });
  if (!pdf) return fail("PDF introuvable.");
  // Signature en ligne : un lien personnel est ajouté au mail (si la préparation échoue, le devis part quand même, à signer à l'ancienne).
  const sig = await createSignatureRequest("devis", id, to).catch(() => null);
  const mail = quoteEmail({
    company: settings.company_name,
    phone: settings.company_phone,
    clientName: q.clients.name,
    number: q.number,
    subject: q.subject,
    totalTtc: formatEUR(q.total_ttc),
    validUntil: q.valid_until ? formatDate(q.valid_until) : null,
    signUrl: sig && "url" in sig ? sig.url : null,
    replaces: oldNumbers,
    intro: o.intro,
  });
  const res = await sendMail({
    to,
    subject: mail.subject,
    text: mail.text,
    html: mail.html,
    fromName: mail.fromName,
    attachment: { filename: pdf.filename, bytes: pdf.bytes },
  });
  await logEmail(sb, {
    kind: "devis",
    to,
    subject: mail.subject,
    ok: res.sent,
    error: res.sent ? undefined : res.reason,
    entity: "quote",
    entityId: id,
  });
  if (!res.sent) return fail(`Le devis n'a PAS été envoyé : ${res.reason}.`);
  await sb
    .from("quotes")
    .update({
      status: q.status === "brouillon" ? "envoye" : q.status,
      sent_at: new Date().toISOString(),
    })
    .eq("id", id);
  const replaced = await markQuotesReplaced(
    id,
    q.client_id,
    ((olds ?? []) as any[]).map((x) => x.id),
  );
  await sb
    .from("interactions")
    .insert({
      client_id: q.client_id,
      kind: "devis",
      summary: `Devis ${q.number} envoyé par e-mail à ${to}${replaced.length ? ` (remplace ${listFr(replaced)})` : ""}`,
    });
  return {
    ok: true,
    message: `Devis ${q.number} envoyé à ${to}.${replaced.length ? ` ${listFr(replaced)} : marqué${replaced.length > 1 ? "s" : ""} « remplacé${replaced.length > 1 ? "s" : ""} ».` : ""}`,
  };
}

const BILLING_SIGN = signatureLines("ProClean Empire", "facturation").join(
  "\n",
);
export const invoiceMailText = (inv: {
  number: string;
  total_ttc: number | string;
  due_date: string | null;
  status: string;
  paid_at: string | null;
}, payUrl?: string) =>
  inv.status === "paye"
    ? `Bonjour,\n\nVeuillez trouver ci-joint la facture ${inv.number} d'un montant de ${formatEUR(inv.total_ttc)} TTC, acquittée${inv.paid_at ? ` le ${formatDate(inv.paid_at)}` : ""}. Aucun règlement n'est à effectuer : merci pour votre confiance.\n\nCordialement,\n${BILLING_SIGN}`
    : `Bonjour,\n\nVeuillez trouver ci-joint la facture ${inv.number} d'un montant de ${formatEUR(inv.total_ttc)} TTC, à régler avant le ${formatDate(inv.due_date)}.${payUrl ? `\n\n${payLine(payUrl)}` : ""}\n\nCordialement,\n${BILLING_SIGN}`;

/** Renvoi d'une facture DÉJÀ émise. Un brouillon ne part jamais d'ici : il se valide sur sa fiche (numéro définitif, contrôle des prix). */
export async function sendInvoiceCore(
  id: string,
  o: { to: string[]; ackReserved?: boolean },
): Promise<SendResult> {
  const sb = createClient();
  if (!o.to.length) return fail("Cochez au moins une adresse e-mail.");
  const { data: inv } = await sb
    .from("invoices")
    .select(
      "number, total_ttc, due_date, status, paid_at, client_id, sent_at, sent_to, clients(name, is_reserved)",
    )
    .eq("id", id)
    .maybeSingle();
  const i = inv as any;
  if (!i || !i.number || i.status === "brouillon")
    return fail(
      "Seule une facture émise peut être envoyée d'ici : validez d'abord le brouillon sur sa fiche.",
    );
  if (i.status === "annule") return fail("Cette facture est annulée.");
  if (i.clients?.is_reserved && !o.ackReserved)
    return fail(
      `Contact réservé (${i.clients.name}) : confirmation explicite du patron requise.`,
    );
  if (sentJustNow(i.sent_at, i.sent_to, o.to))
    return {
      ok: true,
      message: `Facture ${i.number} déjà envoyée à ${o.to.join(", ")} il y a moins de deux minutes : pas de second envoi.`,
    };
  const pdf = await buildPdf("facture", id);
  if (!pdf) return fail("PDF introuvable.");
  const res = await sendMail({
    to: o.to,
    subject: `Facture ${i.number} — ProClean Empire`,
    text: invoiceMailText(i, (await payLinks(sb, [id]))[id]),
    fromName: senderName("ProClean Empire", "facturation"),
    track: { entity: "invoice", entityId: id },
    attachment: { filename: pdf.filename, bytes: pdf.bytes },
  });
  await logEmail(sb, {
    kind: "facture",
    to: o.to.join(", "),
    subject: `Facture ${i.number} (renvoi)`,
    ok: res.sent,
    error: res.sent ? undefined : res.reason,
    entity: "invoice",
    entityId: id,
  });
  if (!res.sent) return fail(`Facture non envoyée : ${res.reason}.`);
  await sb
    .from("invoices")
    .update({ sent_at: new Date().toISOString(), sent_to: o.to.join(", ") })
    .eq("id", id);
  return {
    ok: true,
    message: `Facture ${i.number} envoyée à ${o.to.join(", ")}.`,
  };
}

/** Compte rendu d'intervention (PDF : travaux cochés + photos) envoyé au client. Sans photo, rien ne part. */
export async function sendReportCore(
  id: string,
  o: { to: string[]; message?: string | null; ackReserved?: boolean },
): Promise<SendResult> {
  const sb = createClient();
  if (!o.to.length) return fail("Cochez au moins une adresse e-mail.");
  const pdf = await buildReportPdf(id);
  if (!pdf) return fail("Intervention introuvable.");
  if (!pdf.photos)
    return fail(
      "Aucune photo exploitable pour cette intervention : ajoutez des photos avant d'envoyer le compte rendu.",
    );
  const { data: cl } = await sb
    .from("clients")
    .select("name, is_reserved")
    .eq("id", pdf.clientId)
    .maybeSingle();
  if (cl?.is_reserved && !o.ackReserved)
    return fail(
      `Contact réservé (${cl.name}) : confirmation explicite du patron requise.`,
    );
  const settings = await getSettings(sb);
  const mail = reportEmail({
    company: settings.company_name,
    phone: settings.company_phone,
    title: pdf.title,
    dateLabel: pdf.dateLabel,
    message: o.message,
  });
  const res = await sendMail({
    to: o.to,
    subject: mail.subject,
    text: mail.text,
    html: mail.html,
    fromName: mail.fromName,
    attachment: { filename: pdf.filename, bytes: pdf.bytes },
  });
  await logEmail(sb, {
    kind: "compte_rendu",
    to: o.to.join(", "),
    subject: mail.subject,
    ok: res.sent,
    error: res.sent ? undefined : res.reason,
    entity: "intervention",
    entityId: id,
  });
  if (!res.sent) return fail(`Compte rendu non envoyé : ${res.reason}.`);
  await sb
    .from("interactions")
    .insert({
      client_id: pdf.clientId,
      kind: "email",
      summary: `Compte rendu d'intervention (${pdf.title}, ${pdf.dateLabel.toLowerCase()}) envoyé à ${o.to.join(", ")} — ${pdf.photos} photo${pdf.photos > 1 ? "s" : ""}`,
    });
  return {
    ok: true,
    message: `Compte rendu envoyé à ${o.to.join(", ")} (${pdf.photos} photo${pdf.photos > 1 ? "s" : ""}).`,
  };
}
