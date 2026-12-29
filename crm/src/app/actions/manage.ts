"use server";

import { MANUAL_DATE_MARK } from "@/lib/concierge/plan";
import { requireOwner } from "@/lib/auth";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { checked, dbMessage, flash, numField, str } from "@/lib/data";
import { requireReservedAck } from "@/lib/action-helpers";
import { parisToday } from "@/lib/domain/dates";
import { clientImpact } from "@/lib/impact";

/**
 * « Pleine main » : modifier et supprimer partout. Seules garde-fous :
 *  - une facture ÉMISE ne se supprime jamais (obligation comptable) : elle s'annule, et son client s'archive ;
 *  - une mission déjà FACTURÉE reste figée.
 * Chaque suppression est conservée, ligne complète, dans le journal des modifications.
 */
const refresh = () => { for (const p of ["/", "/clients", "/contrats", "/sites", "/missions", "/equipe", "/catalogue", "/paiements", "/demandes", "/planning", "/actions"]) revalidatePath(p); };

// ───────────── Clients ─────────────
export async function deleteClientAction(id: string, fd: FormData) {
  await requireOwner();
  const back = `/clients/${id}`;
  const sb = createClient();
  const { data: c } = await sb.from("clients").select("name").eq("id", id).maybeSingle();
  if (!c) flash("/clients", "error", "Client introuvable.");
  await requireReservedAck(id, fd, back);
  const impact = await clientImpact(id);
  if (impact.issued > 0) {
    flash(back, "error", `${c!.name} a ${impact.issued} facture(s) émise(s) : la loi impose de les conserver. Archivez ce client à la place (il disparaît des listes, ses factures restent consultables).`);
  }
  // Vérifié avant toute suppression : sinon les brouillons partiraient et le client resterait.
  const { count: signed } = await sb.from("signature_requests").select("id", { count: "exact", head: true }).eq("client_id", id).eq("status", "signe");
  if (signed) flash(back, "error", `${c!.name} a un devis ou un contrat signé, qui doit être conservé. Archivez ce client à la place.`);
  // Brouillons et devis d'abord (la base refuse de supprimer un client qui a encore des devis ou des factures).
  const e1 = await sb.from("invoices").delete().eq("client_id", id).eq("status", "brouillon");
  if (e1.error) flash(back, "error", dbMessage(e1.error));
  const e2 = await sb.from("quotes").delete().eq("client_id", id);
  if (e2.error) flash(back, "error", dbMessage(e2.error));
  const e3 = await sb.from("clients").delete().eq("id", id);
  if (e3.error) flash(back, "error", dbMessage(e3.error));
  refresh();
  flash("/clients", "ok", `${c!.name} supprimé, avec ses ${impact.contracts} contrat(s), ${impact.missions} mission(s) et ${impact.quotes} devis.`);
}

export async function archiveClientAction(id: string, archive: boolean) {
  await requireOwner();
  const { error } = await createClient().from("clients").update({ status: archive ? "inactif" : "actif", ...(archive ? { auto_send_invoices: false } : {}) }).eq("id", id);
  if (error) flash(`/clients/${id}`, "error", dbMessage(error));
  refresh();
  flash(`/clients/${id}`, "ok", archive ? "Client archivé : il n'apparaît plus dans les nouvelles factures automatiques." : "Client réactivé.");
}

export async function deleteInteractionAction(id: string, clientId: string) {
  await requireOwner();
  const { error } = await createClient().from("interactions").delete().eq("id", id);
  if (error) flash(`/clients/${clientId}`, "error", dbMessage(error));
  revalidatePath(`/clients/${clientId}`);
  flash(`/clients/${clientId}`, "ok", "Ligne d'historique supprimée.");
}

// ───────────── Contrats, sites, équipe, catalogue ─────────────
export async function deleteContractAction(id: string, fd: FormData) {
  await requireOwner();
  const back = `/contrats/${id}`;
  const sb = createClient();
  const { data: k } = await sb.from("contracts").select("label, client_id").eq("id", id).maybeSingle();
  if (!k) flash("/contrats", "error", "Contrat introuvable.");
  await requireReservedAck(k!.client_id, fd, back);
  // Vérifié avant de retirer les passages : un contrat signé se conserve (la base le refuse aussi).
  const { count: signed } = await sb.from("signature_requests").select("id", { count: "exact", head: true }).eq("contract_id", id).eq("status", "signe");
  if (signed) flash(back, "error", `Le contrat « ${k!.label} » est signé : il se conserve avec sa preuve. Résiliez-le au lieu de le supprimer.`);
  // Les passages à venir, non facturés, sont retirés avec le contrat ; l'historique (réalisé, facturé) est conservé.
  const { data: gone, error: e0 } = await sb.from("interventions").delete().eq("contract_id", id).is("invoice_id", null).in("stage", ["brouillon", "planifiee", "affectee"]).gte("scheduled_date", parisToday()).select("id");
  if (e0) flash(back, "error", dbMessage(e0));
  const { error } = await sb.from("contracts").delete().eq("id", id);
  if (error) flash(back, "error", dbMessage(error));
  refresh();
  flash("/contrats", "ok", `Contrat « ${k!.label} » supprimé (${gone?.length ?? 0} passage(s) à venir retiré(s) ; l'historique est conservé).`);
}

export async function deleteSiteAction(id: string) {
  await requireOwner();
  const sb = createClient();
  const { data: s } = await sb.from("sites").select("name").eq("id", id).maybeSingle();
  const { error } = await sb.from("sites").delete().eq("id", id);
  if (error) flash(`/sites/${id}`, "error", dbMessage(error));
  refresh();
  flash("/sites", "ok", `Site « ${s?.name ?? ""} » supprimé (ses missions et contrats sont conservés, sans site).`);
}

export async function deleteStaffAction(id: string) {
  await requireOwner();
  const sb = createClient();
  const { data: s } = await sb.from("staff").select("full_name").eq("id", id).maybeSingle();
  const { error } = await sb.from("staff").delete().eq("id", id);
  if (error) flash("/equipe", "error", dbMessage(error));
  refresh();
  flash("/equipe", "ok", `${s?.full_name ?? "Agent"} supprimé(e) : ses missions à venir repassent « sans intervenant », son lien mobile ne fonctionne plus.`);
}

export async function deleteServiceAction(id: string) {
  await requireOwner();
  const { error } = await createClient().from("services").delete().eq("id", id);
  if (error) flash("/catalogue", "error", dbMessage(error));
  refresh();
  flash("/catalogue", "ok", "Prestation supprimée du catalogue (les devis et factures déjà faits ne changent pas).");
}

// ───────────── Paiements, demandes ─────────────
export async function deletePaymentAction(id: string) {
  await requireOwner();
  const sb = createClient();
  const { data: p } = await sb.from("payments").select("match_status").eq("id", id).maybeSingle();
  if (p?.match_status === "rapproche") flash("/paiements", "error", "Ce paiement est rapproché d'une facture : annulez d'abord le rapprochement.");
  const { error } = await sb.from("payments").delete().eq("id", id);
  if (error) flash("/paiements", "error", dbMessage(error));
  refresh();
  flash("/paiements", "ok", "Paiement supprimé.");
}

export async function deleteRequestAction(id: string) {
  await requireOwner();
  const { error } = await createClient().from("quote_requests").delete().eq("id", id);
  if (error) flash("/demandes", "error", dbMessage(error));
  refresh();
  flash("/demandes", "ok", "Demande supprimée (la fiche du contact est conservée).");
}

// ───────────── Missions : modifier et supprimer ─────────────
export async function updateMissionAction(id: string, fd: FormData) {
  await requireOwner();
  const back = `/missions/${id}`;
  const sb = createClient();
  const { data: m } = await sb.from("interventions").select("invoice_id, source_key, scheduled_date, start_time, notes").eq("id", id).maybeSingle();
  if (!m) flash("/missions", "error", "Mission introuvable.");
  if (m!.invoice_id) flash(back, "error", "Mission déjà facturée : date, prix et quantité ne changent plus (annulez la facture d'abord).");
  const title = str(fd, "title"), date = str(fd, "scheduled_date");
  if (!title || !date) flash(back, "error", "Désignation et date obligatoires.");
  const billable = checked(fd, "billable");
  const price = numField(fd, "unit_price_ht");
  if (billable && price === null) flash(back, "error", "Une mission facturable doit avoir un prix (ou décochez « facturable »).");
  // Ménage de conciergerie dont on change la date ou l'heure : on le marque pour que la synchronisation des séjours ne le remette pas à l'ancienne date.
  const startTime = str(fd, "start_time");
  const conc = String((m as any).source_key ?? "").startsWith("conc:");
  const moved = conc && (date !== (m as any).scheduled_date || (startTime ?? "") !== String((m as any).start_time ?? "").slice(0, 5));
  const notes = moved && !String((m as any).notes ?? "").includes(MANUAL_DATE_MARK) ? `${(m as any).notes ? `${(m as any).notes}\n` : ""}${MANUAL_DATE_MARK}` : undefined;
  const { error } = await sb.from("interventions").update({
    ...(notes !== undefined ? { notes } : {}),
    title, scheduled_date: date, start_time: startTime, duration_hours: numField(fd, "duration_hours"),
    quantity: numField(fd, "quantity") ?? 1, unit_price_ht: billable ? price : null, billable, site_id: str(fd, "site_id")
  }).eq("id", id);
  if (error) flash(back, "error", dbMessage(error));
  refresh();
  flash(back, "ok", "Mission modifiée.");
}

export async function deleteMissionAction(id: string) {
  await requireOwner();
  const back = `/missions/${id}`;
  const sb = createClient();
  // Une mission issue d'un contrat, supprimée, serait recréée le lendemain : elle est annulée à la place.
  const { data: m } = await sb.from("interventions").select("source_key").eq("id", id).maybeSingle();
  const fromContract = String(m?.source_key ?? "").startsWith("contract:");
  const { error } = fromContract
    ? await sb.from("interventions").update({ stage: "annulee" }).eq("id", id)
    : await sb.from("interventions").delete().eq("id", id);
  if (error) flash(back, "error", dbMessage(error));
  refresh();
  flash("/missions", "ok", fromContract ? "Mission de contrat annulée (conservée pour qu'elle ne soit pas recréée)." : "Mission supprimée.");
}

// ───────────── Journal : e-mails en échec ─────────────
/** Marque les e-mails en échec comme « traités » : l'alerte Urgent disparaît, l'historique reste dans le Journal. */
export async function dismissMailFailuresAction() {
  await requireOwner();
  const { error } = await createClient().from("email_log").update({ acknowledged: true }).eq("ok", false).eq("acknowledged", false);
  if (error) flash("/journal", "error", dbMessage(error));
  refresh();
  revalidatePath("/journal");
  flash("/journal", "ok", "E-mails en échec marqués comme traités.");
}
