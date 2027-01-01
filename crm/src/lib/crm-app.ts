/**
 * Application « PCE Gestion » (iPhone du patron et de l'équipe) : ce qu'elle a le droit de demander à /api/crm/app.
 * Chaque action vérifie elle-même, en première ligne, que la personne est le patron ou a le droit demandé : rien de plus n'est ouvert ici.
 */
export const CRM_ACTIONS = {
  activity: ["setInvoiceActivityAction", "classifyContractsAction"],
  clients: ["createClientAction", "updateClientAction", "addInteractionAction", "setPipelineAction", "addClientEmailAction", "deleteClientEmailAction", "toggleClientEmailInvoicesAction", "enrichClientAction"],
  invoices: ["createInvoiceAction", "updateInvoiceAction", "deleteDraftAction", "validateInvoiceAction", "resendInvoiceAction", "sendClientInvoicesAction", "syncQontoForInvoiceAction", "cancelInvoiceAction", "remindInvoiceAction", "sendMandateInvoiceAction"],
  manage: ["deleteClientAction", "archiveClientAction", "deleteInteractionAction", "updateMissionAction", "deleteMissionAction", "deleteContractAction", "deleteSiteAction", "deleteStaffAction", "deleteServiceAction", "deletePaymentAction", "deleteRequestAction", "dismissMailFailuresAction"],
  messages: ["sendToAgentAction", "markAgentMessagesReadAction"],
  missions: ["setStageAction", "validateMissionsAction", "assignStaffAction", "toggleChecklistAction", "addChecklistItemAction", "saveMissionNotesAction", "addIssueAction", "resolveIssueAction", "deletePhotoAction", "publishMissionToAppAction", "saveSiteAction", "linkContractSiteAction", "saveStaffAction", "generateAgentLinkAction", "revokeAgentLinkAction"],
  objectifs: ["saveYearGoalAction", "saveGoalsAction", "askPlanAction", "saveThresholdsAction"],
  payments: ["syncQontoAction", "syncQontoQuietAction", "reconcileFromInvoiceAction", "markInvoicePaidAction", "unreconcileAction", "reconcileAction", "ignorePaymentAction", "addManualPaymentAction", "classifyPaymentAction", "unclassifyPaymentAction"],
  planning: ["addInterventionAction", "setInterventionStatusAction", "deleteInterventionAction", "generateFromContractsAction", "markPastDoneAction"],
  prospection: ["logCallAction", "addProspectAction"],
  todo: ["dismissActionAction", "restoreActionAction"],
  sepa: ["createMandateLinkAction", "sendMandateLinkAction", "createAndSendMandateAction", "chargeInvoiceSepaAction"],
  "auto-billing": ["generateDraftsNowAction", "setAutoSendAllAction", "sendTestEmailAction", "toggleClientAutoSendAction"],
  calendar: ["addExternalCalendarAction", "removeExternalCalendarAction"],
  conciergerie: ["saveListingAction", "deleteListingAction", "syncListingNowAction", "runAllAction", "toggleAutomationAction", "saveRevenueAction", "createCommissionDraftAction", "saveListingWatchAction", "addPricePeriodAction", "addMarketPriceAction", "addReviewAction", "addImprovementAction", "setImprovementStatusAction", "deleteWatchRowAction"],
  contracts: ["createContractAction", "updateContractAction", "terminateContractAction", "applyContractPlanningAction"],
  inbox: ["replyInboxAction", "setInboxStatusAction"],
  jarvis: ["runAgentAction", "instructAgentAction", "decideActionAction", "setAlertStatusAction", "completeTaskAction"],
  live: ["adminLiveAction"],
  nettoyeur: ["adminPostMessageAction"],
  nettoyeurs: ["approveCleanerAction", "renewCleanerLinkAction", "setCleanerStatusAction", "toggleFavoriteAction", "publishJobAction", "publishAllJobsAction", "cancelJobAction", "validateJobAction", "requestRedoAction", "saveMarketplaceSettingsAction", "createPayoutsAction", "createManualPayoutAction", "markPayoutPaidAction", "setDepartureAction", "sendControlAction", "setLinenStatusAction", "acceptBookingAction", "refuseBookingAction", "createManualJobAction", "reanalyzeJobAction", "analyzeListingAction", "clearListingReferenceAction", "saveListingGuideAction", "createCourierAction", "renewCourierLinkAction", "setCourierActiveAction", "createPartnerAccessAction", "setPartnerActiveAction", "setListingLinenAction", "setListingRoomsAction", "setListingAttentionAction", "inviteListingOwnerAction", "uploadPayslipAction", "deletePayslipAction", "setCleanerLaundryAction"],
  quotes: ["createQuoteAction", "updateQuoteAction", "setQuoteStatusAction", "convertQuoteAction", "sendQuoteEmailAction", "followupQuoteNowAction", "createContractFromQuoteAction", "deleteQuoteAction"],
  requests: ["createQuoteFromRequestAction", "setRequestStatusAction", "dismissSpamRequestAction", "restoreQuarantinedAction", "deleteQuarantinedAction"],
  services: ["saveServiceAction", "toggleServiceAction", "applySuggestedPriceAction", "setDefaultMarginAction"],
  settings: ["saveSettingsAction", "setOnlinePaymentAction", "generateCalendarLinkAction", "revokeCalendarLinkAction", "createAgentConnectorAction", "revokeAgentConnectorAction", "inviteAccountantAction", "revokeAccountantAction"],
  signature: ["sendContractForSignatureAction", "markContractSignedAction"],
  suppliers: ["saveSupplierAction", "deleteSupplierAction", "addSupplierPaymentAction", "deleteSupplierPaymentAction", "attachPaymentDocumentAction", "removePaymentDocumentAction"],
  team: ["inviteTeamAction", "updateTeamMemberAction", "revokeTeamMemberAction", "reinviteTeamMemberAction"],
  veille: ["saveCompetitorAction", "followCompetitorAction", "deleteCompetitorAction", "saveWatchAction", "toggleWatchDoneAction", "deleteWatchAction", "saveCertificationAction", "setCertificationStatusAction", "deleteCertificationAction", "enrichCompetitorAction", "askCompetitorResearchAction", "loadTerritoryAction", "saveTargetsAction", "excludeTargetAction", "targetToProspectAction", "saveZoneAction", "setZoneStatusAction", "addZoneAction"]
} as const;
export type CrmModule = keyof typeof CRM_ACTIONS;

const OU = new Map<string, CrmModule>((Object.keys(CRM_ACTIONS) as CrmModule[]).flatMap((m) => CRM_ACTIONS[m].map((a) => [a, m] as [string, CrmModule])));
/** Fichier où se trouve une action permise ; rien pour toute autre demande. */
export const crmModuleOf = (action: unknown): CrmModule | null => (typeof action === "string" ? OU.get(action) ?? null : null);

/**
 * Documents que l'application peut recevoir : les mêmes adresses que le site, et aucune autre.
 * Chaque adresse garde son propre contrôle des droits (voir src/app/api/…/route.ts).
 */
const UUID = "([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})";
const DOCUMENTS = {
  facture: [`/api/factures/${UUID}/pdf`, "id"], devis: [`/api/devis/${UUID}/pdf`, "id"], contrat: [`/api/contrats/${UUID}/pdf`, "id"], signature: [`/api/signature/${UUID}/pdf`, "id"],
  export: ["/api/compta/export", ""], facturesPdf: ["/api/compta/factures-pdf", ""], factureNumero: ["/api/compta/facture/([\\w-]{1,40})", "number"], justificatif: [`/api/compta/justificatif/${UUID}`, "id"],
  virements: ["/api/nettoyeurs/virements", ""], autofacture: [`/api/nettoyeurs/factures/${UUID}`, "id"],
  modele: ["/api/processus/modeles/([a-z-]{1,40})", "type"], processus: ["/api/processus/([a-z0-9-]{1,80})", "slug"], contratEntrepreneur: ["/api/recrutement/contrat", ""]
} as const;
export type CrmDocument = keyof typeof DOCUMENTS;
export const CRM_DOCUMENTS = Object.keys(DOCUMENTS) as CrmDocument[];
export function crmDocument(path: unknown): { kind: CrmDocument; params: Record<string, string>; query: string } | null {
  if (typeof path !== "string" || path.length > 1500) return null;
  const [p = "", query = ""] = path.split("?");
  for (const kind of CRM_DOCUMENTS) { const [re, nom] = DOCUMENTS[kind], m = new RegExp(`^${re}$`).exec(p); if (m) return { kind, params: nom ? { [nom]: m[1]! } : {}, query }; }
  return null;
}
/** Envois de photos que l'application peut faire : référence d'un logement, devis par photos. */
export const CRM_ENVOIS = ["/api/conciergerie/reference", "/api/devis/ia"] as const;
/** Codes et liens montrés une seule fois : le site les garde deux minutes dans un cookie, l'application les reçoit avec la réponse. */
export const CRM_UNE_FOIS = ["team_invite", "accountant_invite", "agent_mcp", "calendar_link", "cleaner_link", "partner_link", "agent_link"] as const;

/**
 * Jeton de connexion reçu de l'application : sa forme et le temps qui lui reste (en secondes). La signature est vérifiée ensuite par la base.
 * Un jeton trop court est refusé avant l'action, pour qu'une opération ne soit jamais coupée au milieu.
 */
export function bearer(header: string | null, now = Date.now()): { token: string; reste: number } | null {
  const m = /^Bearer ([\w-]+\.([\w-]+)\.[\w-]+)$/.exec(header ?? "");
  if (!m) return null;
  try {
    const { exp } = JSON.parse(Buffer.from(m[2]!, "base64url").toString("utf8")) as { exp?: unknown };
    return typeof exp === "number" ? { token: m[1]!, reste: exp - Math.floor(now / 1000) } : null;
  } catch { return null; }
}
