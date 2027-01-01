import { Alert, Platform, Share } from "react-native";
import { ecranCourant, SITE, va } from "./ecran";
import { Formulaire } from "./formulaire";
import { jeton } from "./gestion/supabase";
import { garde } from "./next-headers";
import { enTexte } from "./fichier";

/** Vrai quand la personne vient de confirmer dans une fenêtre du site (validation d'une facture, relance…). */
export const confirmation = { faite: false };

/** Ce qui part chez un client, touche à l'argent ou efface : jamais sans une question, même si le site n'en pose pas. */
const A_CONFIRMER: Record<string, string> = {
  validateInvoiceAction: "Valider cette facture ?", resendInvoiceAction: "Renvoyer la facture au client ?", remindInvoiceAction: "Relancer le client ?",
  sendClientInvoicesAction: "Envoyer ces factures au client ?", sendMandateInvoiceAction: "Envoyer la facture et le mandat ?", cancelInvoiceAction: "Annuler cette facture ?", markInvoicePaidAction: "Enregistrer ce paiement ?",
  reconcileFromInvoiceAction: "Rapprocher ce paiement ?", chargeInvoiceSepaAction: "Lancer le prélèvement ?", createAndSendMandateAction: "Envoyer le mandat au client ?", sendMandateLinkAction: "Envoyer le lien de mandat au client ?",
  createMandateLinkAction: "Créer un lien de mandat ?", deleteDraftAction: "Supprimer ce brouillon ?", deleteClientAction: "Supprimer ce client ?", archiveClientAction: "Changer l'état de ce client ?", deleteInteractionAction: "Supprimer cet échange ?",
  deleteMissionAction: "Supprimer cette mission ?", deleteInterventionAction: "Supprimer ce passage ?", deleteClientEmailAction: "Supprimer cette adresse ?", deletePhotoAction: "Supprimer cette photo ?",
  publishMissionToAppAction: "Proposer ce ménage aux nettoyeurs ?", generateFromContractsAction: "Créer les passages du mois d'après les contrats ?", sendQuoteEmailAction: "Envoyer ce devis au client ?", followupQuoteNowAction: "Relancer le client pour ce devis ?", convertQuoteAction: "Transformer ce devis en facture ?", createContractFromQuoteAction: "Créer le contrat depuis ce devis ?", deleteQuoteAction: "Supprimer ce devis ?",
  sendContractForSignatureAction: "Envoyer le contrat à signer au client ?", markContractSignedAction: "Marquer ce contrat comme signé ?", terminateContractAction: "Résilier ce contrat ?", deleteContractAction: "Supprimer ce contrat ?", applyContractPlanningAction: "Créer le planning de ce contrat ?",
  generateDraftsNowAction: "Créer les brouillons de factures maintenant ?", setAutoSendAllAction: "Changer l'envoi automatique pour tous les clients ?", toggleClientAutoSendAction: "Changer l'envoi automatique pour ce client ?", sendTestEmailAction: "Envoyer un e-mail d'essai ?",
  deletePaymentAction: "Supprimer ce paiement ?", addManualPaymentAction: "Enregistrer ce paiement ?", reconcileAction: "Rapprocher ce paiement ?", ignorePaymentAction: "Ignorer ce paiement ?", createPayoutsAction: "Préparer les paiements des nettoyeurs ?", createManualPayoutAction: "Créer ce paiement ?", markPayoutPaidAction: "Marquer ce paiement comme versé ?",
  deleteSiteAction: "Supprimer ce site ?", deleteStaffAction: "Supprimer cette personne ?", deleteServiceAction: "Supprimer cette prestation ?", deleteRequestAction: "Supprimer cette demande ?", deleteQuarantinedAction: "Supprimer ce message ?", deleteSupplierAction: "Supprimer ce fournisseur ?", deleteSupplierPaymentAction: "Supprimer ce paiement fournisseur ?", removePaymentDocumentAction: "Retirer ce justificatif ?", deletePayslipAction: "Supprimer cette fiche de paie ?",
  deleteListingAction: "Supprimer ce logement ?", deleteWatchRowAction: "Supprimer cette ligne ?", clearListingReferenceAction: "Effacer la référence de ce logement ?", runAllAction: "Lancer toutes les tâches de la conciergerie ?", createCommissionDraftAction: "Créer la facture de commission ?", deleteCompetitorAction: "Supprimer ce concurrent ?", deleteWatchAction: "Supprimer cette note ?", deleteCertificationAction: "Supprimer cette certification ?", removeExternalCalendarAction: "Retirer ce calendrier ?",
  publishJobAction: "Proposer ce ménage aux nettoyeurs ?", publishAllJobsAction: "Proposer tous ces ménages aux nettoyeurs ?", cancelJobAction: "Annuler ce ménage ?", validateJobAction: "Valider ce ménage ?", requestRedoAction: "Demander de refaire ce ménage ?", approveCleanerAction: "Valider ce nettoyeur ?", setCleanerStatusAction: "Changer l'accès de ce nettoyeur ?", acceptBookingAction: "Accepter cette réservation ?", refuseBookingAction: "Refuser cette réservation ?", renewCleanerLinkAction: "Créer un nouveau lien ? L'ancien ne marchera plus.", renewCourierLinkAction: "Créer un nouveau lien ? L'ancien ne marchera plus.",
  generateAgentLinkAction: "Créer un nouveau lien ? L'ancien ne marchera plus.", revokeAgentLinkAction: "Couper l'accès de cette personne ?", createPartnerAccessAction: "Créer cet accès client ?", inviteListingOwnerAction: "Inviter ce propriétaire ?", setOnlinePaymentAction: "Changer le paiement en ligne ?", generateCalendarLinkAction: "Créer un nouveau lien ? L'ancien ne marchera plus.", revokeCalendarLinkAction: "Couper ce lien ?", createAgentConnectorAction: "Créer ce lien d'accès ?", revokeAgentConnectorAction: "Couper ce lien ?",
  inviteAccountantAction: "Inviter ce comptable ?", revokeAccountantAction: "Couper l'accès du comptable ?", inviteTeamAction: "Inviter cette personne ?", revokeTeamMemberAction: "Couper l'accès de cette personne ?", reinviteTeamMemberAction: "Renvoyer l'invitation ?", replyInboxAction: "Envoyer cette réponse ?", decideActionAction: "Confirmer cette décision ?",
  markPastDoneAction: "Marquer tous les passages passés comme réalisés ?", validateMissionsAction: "Valider ces missions ?"
};
/** E-mails rédigés par l'assistant : ils ne s'approuvent que sur le site (règle vérifiée par tests/agent-mail-guard). */
const SUR_SITE = /^(approveAndSendEmail|rejectPreparedEmail)Action$/;
const demande = (titre: string) => new Promise<boolean>((ok) => {
  if (Platform.OS === "web") { ok((globalThis as any).confirm?.(titre) ?? true); return; }
  Alert.alert(titre, undefined, [{ text: "Non", style: "cancel", onPress: () => ok(false) }, { text: "Oui", onPress: () => ok(true) }], { cancelable: true, onDismiss: () => ok(false) });
});

/** Appelle l'action du CRM par sa porte d'entrée (/api/crm/app), avec le compte connecté. Une redirection du site devient un changement d'écran. */
export async function appelle(action: string, args: unknown[]): Promise<any> {
  if (SUR_SITE.test(action)) { confirmation.faite = false; return { ok: false, error: "Par sécurité, les e-mails préparés par l'assistant se valident sur le site. Rien n'a été envoyé.", __panne: true }; }
  const question = A_CONFIRMER[action], deja = confirmation.faite; confirmation.faite = false;
  if (question && !deja && !(await demande(question))) return { __annule: true };
  const t = await jeton().catch(() => null);
  if (!t) return { ok: false, error: "Connexion impossible. Vérifiez internet, ou reconnectez-vous.", __panne: true };
  let j: { result?: any; redirect?: string; error?: string; uneFois?: Record<string, string> } | null = null, ok = false;
  try {
    const r = await fetch(`${SITE}/api/crm/app`, {
      method: "POST", credentials: "omit", headers: { "content-type": "application/json", authorization: `Bearer ${t}` },
      body: JSON.stringify({ action, args: await Promise.all(args.map(async (a) => (a instanceof Formulaire ? { __fd: await Promise.all([...a.entries()].map(async ([k, v]) => [k, await enTexte(v)])) } : a))) })
    });
    ok = r.ok; j = await r.json().catch(() => null);
  } catch { return { ok: false, error: "La réponse n'est pas arrivée. Vérifiez si l'action a été faite avant de recommencer.", __panne: true }; }
  if (!ok || !j) return { ok: false, error: j?.error ?? "Une erreur est survenue. Vérifiez si l'action a été faite avant de recommencer.", __panne: true };
  if (j.uneFois) garde(j.uneFois);
  if (j.redirect) { va(j.redirect, true); return { ok: false, __redirige: true }; }
  return j.result;
}

/** Un PDF du CRM : reçu avec le compte connecté, puis ouvert dans la feuille de partage (voir, imprimer, enregistrer, envoyer). */
export async function ouvreDocument(path: string) {
  const d = await appelle("document", [path]);
  if (!d?.base64) { Alert.alert("PCE Gestion", d?.error ?? "Document introuvable."); return; }
  if (Platform.OS === "web") { (globalThis as any).__document = d.nom; return; }
  const { File, Paths } = await import("expo-file-system"), f = new File(Paths.cache, String(d.nom).replace(/[^\w.-]/g, "_"));
  if (f.exists) f.delete();
  f.create(); f.write(Uint8Array.from(atob(d.base64), (c) => c.charCodeAt(0)));
  try { await Share.share({ url: f.uri }); } finally { try { f.delete(); } catch { /* le cache se vide tout seul */ } }
}
/** Photos envoyées par une page (référence d'un logement, devis par photos) : même réponse que le site. */
export async function envoie(path: string, fd: Formulaire) {
  const r = await appelle("envoi", [path, fd]);
  return new Response(JSON.stringify(r?.__panne ? { error: r.error } : r?.corps ?? {}), { status: r?.__panne ? 502 : r?.status ?? 500, headers: { "content-type": "application/json" } });
}
/** La recherche d'entreprise du site, avec le compte connecté. */
export async function entreprises(q: string) {
  const r = await appelle("entreprises", [q]);
  return new Response(JSON.stringify(r?.__panne ? { error: r.error } : r ?? { results: [] }), { status: r?.__panne ? 502 : 200, headers: { "content-type": "application/json" } });
}
export const deconnecte = async (_t: string) => { ecranCourant()?.refresh(); };

module.exports = new Proxy({ appelle, confirmation, deconnecte, ouvreDocument, entreprises, envoie, __esModule: true } as Record<string, unknown>, {
  get: (t, n) => (typeof n !== "string" ? undefined : n in t ? t[n] : /Action$/.test(n) ? (t[n] = (...a: unknown[]) => appelle(n, a)) : undefined)
});
