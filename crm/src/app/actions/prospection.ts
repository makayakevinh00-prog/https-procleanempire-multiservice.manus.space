"use server";

import { revalidatePath } from "next/cache";
import { requireAccess } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { dbMessage, flash, str } from "@/lib/data";
import { CALLBACK_PRESETS, OUTCOME_LABEL, callbackFor, isOutcome, isSegment, localInputToUtc, type Outcome } from "@/lib/prospection";

/** Retour sur la page Prospection (filtres gardés) ou sur la fiche client d'où part l'appel (adresse relative uniquement). */
const backTo = (fd: FormData) => {
  const b = str(fd, "back") ?? "";
  const ok = (b.startsWith("/prospection") || /^\/clients\/[0-9a-f-]{36}/.test(b)) && !b.startsWith("//");
  return ok ? b.replace(/[?&](ok|error)=[^&]*/g, "") : "/prospection";
};

/** Après un appel : résultat, note, interlocuteur, coordonnées, rappel programmé et rendez-vous, en une seule validation. */
export async function logCallAction(clientId: string, fd: FormData) {
  await requireAccess("clients");
  const back = backTo(fd);
  const sb = createClient();
  const outcome = str(fd, "outcome");
  if (!isOutcome(outcome)) flash(back, "error", "Choisissez le résultat de l'appel.");
  const o = outcome as Outcome;

  const { data: c } = await sb.from("clients").select("id, name, is_reserved, call_count, pipeline, status").eq("id", clientId).maybeSingle();
  if (!c) flash(back, "error", "Prospect introuvable.");
  if ((c as any).is_reserved) flash(back, "error", "Contact réservé : aucune action de prospection.");

  const note = str(fd, "note");
  const presetRaw = str(fd, "rappel") ?? "auto";
  const preset = CALLBACK_PRESETS.some(([k]) => k === presetRaw) ? presetRaw : "auto";
  const customRaw = str(fd, "rappel_at");
  if (preset === "perso" && !localInputToUtc(customRaw)) flash(back, "error", "Indiquez la date et l'heure du rappel.");
  const next = callbackFor(o, preset, customRaw);
  if (o === "a_rappeler" && !next) flash(back, "error", "« À rappeler » : choisissez quand le rappeler.");

  const rdv = localInputToUtc(str(fd, "rdv_at"));
  if (o === "rdv_pris" && !rdv) flash(back, "error", "Rendez-vous pris : indiquez la date et l'heure.");
  const rdvPlace = str(fd, "rdv_place");

  // Un client déjà actif garde son statut et son pipeline : seul le rendez-vous / le rappel est enregistré.
  const isProspect = (c as any).status === "prospect";
  const patch: Record<string, unknown> = {
    last_call_at: new Date().toISOString(), last_call_outcome: o, call_count: ((c as any).call_count ?? 0) + 1,
    next_call_at: next, next_call_note: next ? note : null
  };
  if (o === "rdv_pris") { patch.appointment_at = rdv; patch.appointment_place = rdvPlace; if (isProspect) patch.pipeline = "rdv_programme"; patch.next_call_at = null; patch.next_call_note = null; }
  else if (rdv) { patch.appointment_at = rdv; patch.appointment_place = rdvPlace; }
  const contact = str(fd, "contact_name"), role = str(fd, "contact_role"), phone = str(fd, "phone"), email = str(fd, "email"), seg = str(fd, "segment");
  if (contact) patch.contact_name = contact;
  if (role) patch.contact_role = role;
  if (phone) patch.phone = phone;
  if (email) patch.email = email;
  if (isSegment(seg)) patch.segment = seg;
  if (isProspect && o === "interesse" && ["nouveau_prospect", null].includes((c as any).pipeline)) patch.pipeline = "a_contacter";

  const { error } = await sb.from("clients").update(patch).eq("id", clientId);
  if (error) flash(back, "error", dbMessage(error));

  const when = (iso: string) => new Date(iso).toLocaleString("fr-FR", { timeZone: "Europe/Paris", weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  const parts = [`Appel : ${OUTCOME_LABEL[o]}`];
  if (contact) parts.push(`interlocuteur ${contact}${role ? ` (${role})` : ""}`);
  if (note) parts.push(note);
  if (o === "rdv_pris" && rdv) parts.push(`RDV le ${when(rdv)}${rdvPlace ? ` — ${rdvPlace}` : ""}`);
  else if (next) parts.push(`à rappeler le ${when(next)}`);
  await sb.from("interactions").insert({ client_id: clientId, kind: o === "rdv_pris" ? "rdv" : "appel", summary: parts.join(" · ") });

  revalidatePath("/prospection"); revalidatePath(`/clients/${clientId}`); revalidatePath("/", "layout");
  flash(back, "ok", o === "rdv_pris" ? `RDV enregistré avec ${(c as any).name}.` : next ? `Appel noté. Rappel programmé : ${when(next)}.` : "Appel noté.");
}

/** Ajout express d'un prospect (nom, téléphone, ville, type). */
export async function addProspectAction(fd: FormData) {
  await requireAccess("clients");
  const back = backTo(fd);
  const name = str(fd, "name");
  if (!name) flash(back, "error", "Le nom est obligatoire.");
  const seg = str(fd, "segment");
  const segment = isSegment(seg) ? seg : "conciergerie";
  const { error } = await createClient().from("clients").insert({
    name: name!, kind: segment === "particulier" || segment === "proprietaire" ? "particulier" : "entreprise", status: "prospect", pipeline: "nouveau_prospect", segment,
    city: str(fd, "city"), phone: str(fd, "phone"), email: str(fd, "email"), contact_name: str(fd, "contact_name"), source: "Prospection manuelle"
  });
  if (error) flash(back, "error", error.code === "23505" ? "Ce prospect existe déjà (même nom ou même téléphone)." : dbMessage(error));
  revalidatePath("/prospection"); revalidatePath("/clients");
  flash(back, "ok", `${name} ajouté à la prospection.`);
}
