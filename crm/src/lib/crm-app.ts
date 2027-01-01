/**
 * Application « PCE Gestion » (iPhone du patron et de l'équipe) : ce qu'elle a le droit de demander à /api/crm/app.
 * Chaque action vérifie elle-même, en première ligne, que la personne est le patron ou a le droit demandé : rien de plus n'est ouvert ici.
 */
export const CRM_ACTIONS = {
  "agent-mail": ["approveAndSendEmailAction", "rejectPreparedEmailAction"],
  activity: ["setInvoiceActivityAction"],
  clients: ["createClientAction", "updateClientAction", "addInteractionAction", "setPipelineAction", "addClientEmailAction", "deleteClientEmailAction", "toggleClientEmailInvoicesAction", "enrichClientAction"],
  invoices: ["createInvoiceAction", "updateInvoiceAction", "deleteDraftAction", "validateInvoiceAction", "resendInvoiceAction", "sendClientInvoicesAction", "syncQontoForInvoiceAction", "cancelInvoiceAction", "remindInvoiceAction", "sendMandateInvoiceAction"],
  manage: ["deleteClientAction", "archiveClientAction", "deleteInteractionAction", "updateMissionAction", "deleteMissionAction"],
  messages: ["sendToAgentAction", "markAgentMessagesReadAction"],
  missions: ["setStageAction", "validateMissionsAction", "assignStaffAction", "toggleChecklistAction", "addChecklistItemAction", "saveMissionNotesAction", "addIssueAction", "resolveIssueAction", "deletePhotoAction", "publishMissionToAppAction"],
  objectifs: ["saveYearGoalAction"],
  payments: ["syncQontoAction", "reconcileFromInvoiceAction", "markInvoicePaidAction", "unreconcileAction"],
  planning: ["addInterventionAction", "setInterventionStatusAction", "deleteInterventionAction", "generateFromContractsAction", "markPastDoneAction"],
  prospection: ["logCallAction"],
  todo: ["dismissActionAction", "restoreActionAction"],
  sepa: ["createMandateLinkAction", "sendMandateLinkAction", "createAndSendMandateAction", "chargeInvoiceSepaAction"]
} as const;
export type CrmModule = keyof typeof CRM_ACTIONS;

const OU = new Map<string, CrmModule>((Object.keys(CRM_ACTIONS) as CrmModule[]).flatMap((m) => CRM_ACTIONS[m].map((a) => [a, m] as [string, CrmModule])));
/** Fichier où se trouve une action permise ; rien pour toute autre demande. */
export const crmModuleOf = (action: unknown): CrmModule | null => (typeof action === "string" ? OU.get(action) ?? null : null);

/** Documents que l'application peut recevoir : le PDF d'une facture. */
export function crmDocument(path: unknown): { kind: "facture"; id: string } | null {
  const m = typeof path === "string" ? /^\/api\/factures\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\/pdf$/.exec(path) : null;
  return m ? { kind: "facture", id: m[1]! } : null;
}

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
