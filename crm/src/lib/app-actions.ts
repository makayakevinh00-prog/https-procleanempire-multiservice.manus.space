/** Actions du site que l'application iPhone a le droit d'appeler par /api/nettoyeur/app. Toute autre demande est refusée. */
export const APP_ACTIONS = [
  "cleanerAcceptAction", "cleanerReleaseAction", "cleanerFinishAction", "cleanerArriveFlowAction", "cleanerFinishFlowAction", "cleanerTaskAction", "cleanerArriveAction",
  "cleanerLinenAction", "cleanerLinenWashedAction", "cleanerLinenPrefAction", "cleanerTrainingSubmitAction", "cleanerRequestPayoutAction", "startIdentityAction",
  "cleanerProfileAction", "cleanerPhoneAction", "cleanerIbanAction", "cleanerAvatarAction", "cleanerZoneAction", "cleanerOnlineAction", "cleanerPingAction", "cleanerTripAction", "cleanerPushAction",
  "cleanerPostMessageAction", "cleanerReportProblemAction", "cleanerDeleteRequestAction",
  "cleanerSignupAction", "cleanerSiretAction", "cleanerRecoverAction", "loginStartAction", "loginVerifyAction", "loginPasswordAction", "logoutAction",
  // Espace client (conciergerie, propriétaire). Le paiement, la marque et la clé d'API restent sur le site.
  "partnerLiveAction", "ownerLiveAction", "partnerInvoicesAction", "partnerSaveListingAction", "partnerLinenAction", "partnerRoomsAction", "partnerAttentionAction", "partnerAnalyzeAction", "partnerPostMessageAction", "partnerRateAction",
  "partnerCleanerPrefAction", "partnerAddCalendarAction", "partnerRemoveCalendarAction", "partnerAddBlockAction", "partnerRemoveBlockAction", "partnerFeedAction",
  "partnerTeamAddAction", "partnerTeamSettingsAction", "partnerTeamStatusAction", "partnerTeamListingAction", "partnerTeamDocAddAction", "partnerTeamDocRemoveAction",
  "partnerOwnerInviteAction", "partnerOwnerListingsAction", "partnerOwnerActiveAction", "partnerOwnerNewLinkAction", "partnerLaundrySaveAction", "partnerLaundryDeleteAction", "partnerListingLaundryAction", "partnerLaundrySendAction",
  "partnerTrialAction"
] as const;
export type AppAction = (typeof APP_ACTIONS)[number];
export const isAppAction = (a: unknown): a is AppAction => typeof a === "string" && (APP_ACTIONS as readonly string[]).includes(a);

/** Petites mémoires de l'appareil (cookies sur le site) que l'application garde dans son coffre et renvoie avec la connexion. */
export const APP_JAR = ["pc_login_email", "pc_spaces", "cleaner_welcome"] as const;

/** Un formulaire voyage sous la forme { __fd: [[nom, valeur], …] } ; le reste doit être une valeur simple. */
export function readArgs(raw: unknown): unknown[] | null {
  if (!Array.isArray(raw) || raw.length > 8) return null;
  return raw.map((a) => {
    const list = a && typeof a === "object" ? (a as { __fd?: unknown }).__fd : null;
    if (!Array.isArray(list)) return a;
    const fd = new FormData();
    for (const e of list) if (Array.isArray(e) && typeof e[0] === "string") fd.append(e[0], String(e[1] ?? ""));
    return fd;
  });
}

/** Une action du site se termine souvent par une redirection : Next la signale par une erreur dont le « digest » contient l'adresse. */
export function redirectUrl(e: unknown): string | null {
  const d = (e as { digest?: unknown } | null)?.digest;
  if (typeof d !== "string" || !d.startsWith("NEXT_REDIRECT;")) return null;
  return d.split(";").slice(2, -2).join(";") || null;
}
