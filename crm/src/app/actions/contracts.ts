"use server";

import { isActivity } from "@/lib/domain/activity";
import { requireAccess, requireOwner } from "@/lib/auth";
import { loadResync } from "@/lib/resync-server";
import { RETIRED_MARK, resyncCount } from "@/lib/domain/resync";
import { publishPendingNow } from "@/lib/marketplace/sync";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { dbMessage, flash, numField, str } from "@/lib/data";
import { contractIssues } from "@/lib/domain/contract-check";

function payload(fd: FormData, back: string) {
  const clientId = str(fd, "client_id");
  const label = str(fd, "label");
  if (!clientId || !label) flash(back, "error", "Client et intitulé sont obligatoires.");
  const mode = str(fd, "billing_mode") ?? "mensuel";
  const start = str(fd, "start_date");
  const end = str(fd, "end_date");
  if (start && end && end < start) flash(back, "error", "La date de fin précède la date de début.");
  const weekdays = fd.getAll("weekdays").map(Number).filter((n) => n >= 1 && n <= 7).sort((a, b) => a - b);
  const hours = numField(fd, "hours_per_visit");
  const visits = numField(fd, "visits_per_week");
  if ((hours !== null && hours <= 0) || (visits !== null && visits <= 0)) flash(back, "error", "Heures et fréquence doivent être positives.");
  const row = {
    client_id: clientId!, label: label!, billing_mode: mode,
    monthly_amount_ht: mode === "mensuel" ? numField(fd, "monthly_amount_ht") : null,
    per_visit_amount_ht: mode === "passage" ? numField(fd, "per_visit_amount_ht") : null,
    // Gestion à pourcentage : les colonnes n'existent qu'après la migration 0026, donc envoyées seulement si elles sont remplies.
    ...(mode === "autre" && numField(fd, "commission_pct") ? { commission_pct: numField(fd, "commission_pct") } : {}),
    ...(mode === "autre" && numField(fd, "commission_base_ht") ? { commission_base_ht: numField(fd, "commission_base_ht") } : {}),
    terms: str(fd, "terms"), start_date: start, end_date: end, status: str(fd, "status") ?? "en_cours",
    hours_per_visit: hours, visits_per_week: visits, site_address: str(fd, "site_address"), notes: str(fd, "notes"),
    weekdays: weekdays.length ? weekdays : null, start_time: str(fd, "start_time"), assignee: str(fd, "assignee"),
    // Formulaire avec liste Équipe / Sites : l'intervenant et le site sont des fiches (le nom est recopié par la base).
    ...(fd.has("staff_id") ? { staff_id: str(fd, "staff_id"), assignee: str(fd, "staff_id") ? str(fd, "staff_name") ?? "équipe" : null } : {}),
    ...(fd.has("site_id") ? { site_id: str(fd, "site_id") } : {}),
    // Famille d'activité : la clé n'est envoyée que si elle est choisie (la colonne n'existe qu'après la migration 0025).
    ...(isActivity(str(fd, "activity")) ? { activity: str(fd, "activity") } : {})
  };
  if (row.status === "actif") {
    const { blocking } = contractIssues({ ...row, billing_mode: mode as "mensuel" | "passage" | "autre", weekdays: row.weekdays });
    if (blocking.length) flash(back, "error", `Contrat actif impossible : renseignez ${blocking.join(", ")} (ou laissez-le « En cours »).`);
  }
  return row;
}

export async function createContractAction(fd: FormData) {
  await requireAccess("contrats");
  const { data, error } = await createClient().from("contracts").insert(payload(fd, "/contrats/new")).select("id").single();
  if (error) flash("/contrats/new", "error", dbMessage(error));
  revalidatePath("/contrats");
  flash(`/contrats/${data!.id}`, "ok", "Contrat créé.");
}

export async function updateContractAction(id: string, fd: FormData) {
  await requireAccess("contrats");
  const back = `/contrats/${id}`;
  const { error } = await createClient().from("contracts").update(payload(fd, back)).eq("id", id);
  if (error) flash(back, "error", dbMessage(error));
  revalidatePath("/contrats");
  revalidatePath("/recrutement");
  flash(back, "ok", "Contrat mis à jour.");
}

export async function terminateContractAction(id: string) {
  await requireAccess("contrats");
  const today = new Date().toISOString().slice(0, 10);
  const { error } = await createClient().from("contracts").update({ status: "resilie", end_date: today }).eq("id", id);
  if (error) flash(`/contrats/${id}`, "error", dbMessage(error));
  revalidatePath("/contrats");
  revalidatePath("/recrutement");
  flash(`/contrats/${id}`, "ok", "Contrat résilié. Vérifiez « Planning à mettre à jour » ci-dessous.");
}

/** Applique au planning l'écart affiché sur la fiche (recalculé ici). Les passages retirés sont annulés, jamais supprimés. */
export async function applyContractPlanningAction(id: string) {
  await requireOwner();
  const back = `/contrats/${id}`;
  const sb = createClient();
  const plan = await loadResync(id);
  if (!plan) flash(back, "error", "Planning illisible : rien n'a été modifié.");
  if (!resyncCount(plan!)) flash(back, "ok", "Le planning correspond déjà au contrat.");
  const fail = (e: { message: string } | null) => { if (e) flash(back, "error", `Planning partiellement mis à jour : ${dbMessage(e)}`); };

  const { data: k } = await sb.from("contracts").select("staff_id").eq("id", id).maybeSingle();
  if (plan!.cancel.length) {
    const ids = plan!.cancel.map((c) => c.id);
    const { data: rows } = await sb.from("interventions").select("id, notes").in("id", ids);
    for (const r of (rows ?? []) as { id: string; notes: string | null }[]) {
      const notes = r.notes?.includes(RETIRED_MARK) ? r.notes : [r.notes, RETIRED_MARK].filter(Boolean).join("\n");
      fail((await sb.from("interventions").update({ stage: "annulee", notes }).eq("id", r.id)).error);
    }
    // Les annonces aux nettoyeurs liées à ces passages sont annulées avec eux.
    fail((await sb.from("cleaning_jobs").update({ status: "annulee" }).in("intervention_id", ids).in("status", ["ouverte", "acceptee", "a_reprendre"])).error);
  }
  for (const u of plan!.update) fail((await sb.from("interventions").update(u.patch).eq("id", u.id)).error);
  for (const r of plan!.revive) fail((await sb.from("interventions").update({ stage: (k as any)?.staff_id ? "affectee" : "planifiee" }).eq("id", r.id)).error);
  if (plan!.add.length) fail((await sb.from("interventions").upsert(plan!.add, { onConflict: "source_key", ignoreDuplicates: true })).error);
  await publishPendingNow();
  revalidatePath("/planning");
  revalidatePath(back);
  flash(back, "ok", `Planning mis à jour : ${plan!.cancel.length} annulé(s), ${plan!.update.length} modifié(s), ${plan!.add.length + plan!.revive.length} ajouté(s).`);
}
