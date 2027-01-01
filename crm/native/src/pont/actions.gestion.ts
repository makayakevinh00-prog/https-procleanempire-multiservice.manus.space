import { Alert, Platform, Share } from "react-native";
import { ecranCourant, SITE, va } from "./ecran";
import { Formulaire } from "./formulaire";
import { jeton } from "./gestion/supabase";

/** Vrai quand la personne vient de confirmer dans une fenêtre du site (validation d'une facture, relance…). */
export const confirmation = { faite: false };

/** Ce qui part chez un client, touche à l'argent ou efface : jamais sans une question, même si le site n'en pose pas. */
const A_CONFIRMER: Record<string, string> = {
  validateInvoiceAction: "Valider cette facture ?", resendInvoiceAction: "Renvoyer la facture au client ?", remindInvoiceAction: "Relancer le client ?",
  sendClientInvoicesAction: "Envoyer ces factures au client ?", sendMandateInvoiceAction: "Envoyer la facture et le mandat ?", cancelInvoiceAction: "Annuler cette facture ?", markInvoicePaidAction: "Enregistrer ce paiement ?",
  reconcileFromInvoiceAction: "Rapprocher ce paiement ?", chargeInvoiceSepaAction: "Lancer le prélèvement ?", createAndSendMandateAction: "Envoyer le mandat au client ?", sendMandateLinkAction: "Envoyer le lien de mandat au client ?",
  createMandateLinkAction: "Créer un lien de mandat ?", deleteDraftAction: "Supprimer ce brouillon ?", deleteClientAction: "Supprimer ce client ?", archiveClientAction: "Changer l'état de ce client ?", deleteInteractionAction: "Supprimer cet échange ?",
  deleteMissionAction: "Supprimer cette mission ?", deleteInterventionAction: "Supprimer ce passage ?", deleteClientEmailAction: "Supprimer cette adresse ?", deletePhotoAction: "Supprimer cette photo ?",
  publishMissionToAppAction: "Proposer ce ménage aux nettoyeurs ?", generateFromContractsAction: "Créer les passages du mois d'après les contrats ?", markPastDoneAction: "Marquer tous les passages passés comme réalisés ?", validateMissionsAction: "Valider ces missions ?"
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
  let j: { result?: any; redirect?: string; error?: string } | null = null, ok = false;
  try {
    const r = await fetch(`${SITE}/api/crm/app`, {
      method: "POST", credentials: "omit", headers: { "content-type": "application/json", authorization: `Bearer ${t}` },
      body: JSON.stringify({ action, args: args.map((a) => (a instanceof Formulaire ? { __fd: [...a.entries()] } : a)) })
    });
    ok = r.ok; j = await r.json().catch(() => null);
  } catch { return { ok: false, error: "La réponse n'est pas arrivée. Vérifiez si l'action a été faite avant de recommencer.", __panne: true }; }
  if (!ok || !j) return { ok: false, error: j?.error ?? "Une erreur est survenue. Vérifiez si l'action a été faite avant de recommencer.", __panne: true };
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
/** La recherche d'entreprise du site, avec le compte connecté. */
export async function entreprises(q: string) {
  const r = await appelle("entreprises", [q]);
  return new Response(JSON.stringify(r?.__panne ? { error: r.error } : r ?? { results: [] }), { status: r?.__panne ? 502 : 200, headers: { "content-type": "application/json" } });
}
export const deconnecte = async (_t: string) => { ecranCourant()?.refresh(); };

module.exports = new Proxy({ appelle, confirmation, deconnecte, ouvreDocument, entreprises, __esModule: true } as Record<string, unknown>, {
  get: (t, n) => (typeof n !== "string" ? undefined : n in t ? t[n] : /Action$/.test(n) ? (t[n] = (...a: unknown[]) => appelle(n, a)) : undefined)
});
