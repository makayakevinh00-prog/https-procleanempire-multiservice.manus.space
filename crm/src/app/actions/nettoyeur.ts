"use server";

import { revalidatePath } from "next/cache";
import { createHash, randomBytes, randomInt } from "node:crypto";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { createPartnerCheckout, createPartnerPortal, partnerBilling, PLANS, planOf, prix, REMISE_ANNUELLE } from "@/lib/partner-billing";
import { requireOwner } from "@/lib/auth";
import { agentClient, agentMessage, isToken } from "@/lib/agent";
import { ibanValid } from "@/lib/cleaner-ui";
import { geocode, inFrance } from "@/lib/zone";
import { checkSiret, siretValid } from "@/lib/siret";
import { checkIcalUrl } from "@/lib/concierge/ical";
import { analyzeReference, type Img } from "@/lib/ai-inspect";
import { sendMail, mailConfigured } from "@/lib/mail";
import { sendPayoutInvoice } from "@/lib/payout-invoice";
import { automationClient, automationSecret } from "@/lib/automation/deps";
import {
  notifyOutcome,
  runAfterAnalysis,
  type AfterOutcome,
} from "@/lib/marketplace/inspect";
import { autoAcceptBookings, trackUrl } from "@/lib/marketplace/auto-accept";
import { hashPassword, passwordOk, verifyPassword } from "@/lib/password";
import { createClient, createAdmin } from "@/lib/supabase/server";
import { stripe } from "@/lib/stripe";
import type { CleanerIdentity } from "@/lib/identity";
import { tripPing } from "@/lib/marketplace/trip";
import type { LiveJob } from "@/lib/live";
import { invoicePayUrl } from "@/lib/pay-link";
import type { ClientInvoice } from "@/lib/partner-invoices";
import {
  MODULES,
  isModule,
  type TrainingResult,
  type TrainingState,
} from "@/lib/formation";

const sha = (c: string) => createHash("sha256").update(c).digest("hex");
const origin = () => {
  const h = headers();
  return `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}`;
};
const base = (t: string, path = "") => `/nettoyeur/${t}${path}`;
const go = (
  t: string,
  path: string,
  kind: "ok" | "error",
  msg: string,
): never => redirect(`${base(t, path)}?${kind}=${encodeURIComponent(msg)}`);
const guard = (t: string) => {
  if (!isToken(t)) redirect("/nettoyeur/invalide");
};

export async function cleanerAcceptAction(token: string, jobId: string) {
  guard(token);
  const { data, error } = await agentClient().rpc("cleaner_accept_job", {
    p_token: token,
    p_job: jobId,
  });
  if (error) go(token, "", "error", agentMessage(error.message));
  const j = data as {
    title?: string;
    date?: string;
    city?: string;
    name?: string;
    amount?: number;
  } | null;
  if (j && mailConfigured()) {
    const day = j.date
      ? new Date(j.date + "T12:00:00Z").toLocaleDateString("fr-FR", {
          weekday: "long",
          day: "numeric",
          month: "long",
          timeZone: "UTC",
        })
      : "";
    await sendMail({
      to: process.env.MAIL_ADMIN ?? "contact@procleanempire.com",
      subject: `Ménage accepté — ${j.title ?? ""}`,
      text: `${j.name ?? "Un nettoyeur"} a accepté un ménage.\n\n${j.title ?? ""}\n${day}${j.city ? ` · ${j.city}` : ""}\nPart du nettoyeur : ${j.amount ?? ""} €\n\nÀ suivre en direct : CRM › Nettoyeurs.`,
    }).catch(() => undefined);
  }
  revalidatePath(base(token), "layout");
  go(
    token,
    "/missions",
    "ok",
    "Ménage accepté. L'adresse et les consignes sont maintenant visibles.",
  );
}

export async function cleanerReleaseAction(token: string, jobId: string) {
  guard(token);
  const { error } = await agentClient().rpc("cleaner_release_job", {
    p_token: token,
    p_job: jobId,
  });
  if (error) go(token, "/missions", "error", agentMessage(error.message));
  revalidatePath(base(token), "layout");
  go(
    token,
    "/missions",
    "ok",
    "Vous vous êtes désisté : le ménage est de nouveau proposé.",
  );
}

/** Après l'envoi : contrôle automatique des photos. Selon le verdict et le réglage : validé tout de suite, à reprendre, ou envoyé à la direction. Ne bloque jamais le nettoyeur. */
async function afterFinish(
  jobId: string,
  name: string,
): Promise<"validee" | "a_reprendre" | "a_verifier"> {
  let o: AfterOutcome = {
    status: "a_verifier",
    verdict: "indisponible",
    summary: "Analyse automatique impossible : erreur du serveur.",
    by: null,
    reason: null,
  };
  try {
    o = await runAfterAnalysis(jobId);
  } catch {
    /* le contrôle automatique est un plus */
  }
  await notifyOutcome(jobId, o, name).catch(() => undefined); // direction et propriétaire prévenus, avec les captures de fin
  return o.status;
}

export async function cleanerFinishAction(
  token: string,
  jobId: string,
  fd: FormData,
) {
  guard(token);
  const c = agentClient();
  const { error } = await c.rpc("cleaner_finish_job", {
    p_token: token,
    p_job: jobId,
    p_note: String(fd.get("note") ?? ""),
  });
  if (error) go(token, "/missions", "error", agentMessage(error.message));
  const { data: ov } = await c.rpc("cleaner_overview", { p_token: token });
  const status = await afterFinish(
    jobId,
    String((ov as any)?.name ?? "Un nettoyeur"),
  );
  revalidatePath(base(token), "layout");
  if (status === "validee")
    go(
      token,
      "/missions",
      "ok",
      "Ménage validé ✔ Vous pouvez partir. Il entre dans vos gains.",
    );
  if (status === "a_reprendre")
    go(
      token,
      "/missions",
      "error",
      "Le contrôle des photos relève des points à reprendre : regardez la liste, reprenez, refaites une photo de chaque zone, puis terminez à nouveau.",
    );
  go(
    token,
    "/missions",
    "ok",
    "Merci ! Votre ménage est envoyé à la direction pour vérification. Attendez ses instructions avant de partir.",
  );
}

/** Mission guidée : pointer l'arrivée sans quitter l'écran (le serveur revérifie jour et ménage). */
export async function cleanerArriveFlowAction(
  token: string,
  jobId: string,
): Promise<{ ok: boolean; error?: string }> {
  if (!isToken(token)) return { ok: false, error: "Lien invalide." };
  const { error } = await agentClient().rpc("cleaner_arrive", {
    p_token: token,
    p_job: jobId,
  });
  if (error) return { ok: false, error: agentMessage(error.message) };
  revalidatePath(base(token), "layout");
  return { ok: true };
}

/** Mission guidée : la vidéo de fin est envoyée, le ménage est terminé et l'IA contrôle tout de suite. Renvoie le résultat sans changer d'écran. */
export async function cleanerFinishFlowAction(
  token: string,
  jobId: string,
  quick = false,
): Promise<{
  ok: boolean;
  status?: "validee" | "a_reprendre" | "a_verifier";
  error?: string;
}> {
  if (!isToken(token)) return { ok: false, error: "Lien invalide." };
  const c = agentClient();
  const { data: lists } = await c.rpc("cleaner_checklists", { p_token: token });
  const left = (
    (lists as Record<string, { done: boolean }[]> | null)?.[jobId] ?? []
  ).some((t) => !t.done);
  // Les tâches sont contrôlées par l'IA d'après la vidéo de fin : le nettoyeur n'a pas à toutes les cocher.
  const { error } = await c.rpc("cleaner_finish_job", {
    p_token: token,
    p_job: jobId,
    p_note: left
      ? "Fin filmée : tâches contrôlées par l'IA d'après la vidéo."
      : "",
  });
  if (error) return { ok: false, error: agentMessage(error.message) };
  // quick : le contrôle de l'IA est lancé à part (/api/nettoyeur/verifier) pour que le nettoyeur n'attende pas.
  if (quick) {
    revalidatePath(base(token), "layout");
    return { ok: true, status: "a_verifier" };
  }
  const { data: ov } = await c.rpc("cleaner_overview", { p_token: token });
  const status = await afterFinish(
    jobId,
    String((ov as any)?.name ?? "Un nettoyeur"),
  );
  revalidatePath(base(token), "layout");
  return { ok: true, status };
}

/** Cocher ou décocher une tâche du ménage (sans recharger la page). */
export async function cleanerTaskAction(
  token: string,
  jobId: string,
  index: number,
  done: boolean,
): Promise<{ ok: boolean; error?: string }> {
  if (!isToken(token)) return { ok: false, error: "Lien invalide." };
  const { error } = await agentClient().rpc("cleaner_check_task", {
    p_token: token,
    p_job: jobId,
    p_index: index,
    p_done: done,
  });
  return error
    ? { ok: false, error: agentMessage(error.message) }
    : { ok: true };
}

/** « Je suis sur place » : pointage d'arrivée. */
export async function cleanerArriveAction(token: string, jobId: string) {
  guard(token);
  const { error } = await agentClient().rpc("cleaner_arrive", {
    p_token: token,
    p_job: jobId,
  });
  if (error) go(token, "/missions", "error", agentMessage(error.message));
  revalidatePath(base(token), "layout");
  go(
    token,
    "/missions",
    "ok",
    "Arrivée pointée. Commencez par les photos (ou la vidéo) avant le ménage.",
  );
}

/** Suivi des draps : déposer (poste ou livreur), récupérer au retour, remettre en place. */
export async function cleanerLinenAction(
  token: string,
  jobId: string,
  fd: FormData,
) {
  guard(token);
  const { error } = await agentClient().rpc("cleaner_linen_update", {
    p_token: token,
    p_job: jobId,
    p_status: String(fd.get("status") ?? ""),
    p_method: String(fd.get("method") ?? "") || null,
    p_tracking: String(fd.get("tracking") ?? "") || null,
  });
  if (error) go(token, "/missions", "error", agentMessage(error.message));
  revalidatePath(base(token), "layout");
  go(token, "/missions", "ok", "Draps mis à jour. Merci !");
}

/** Formation : la correction se fait dans la base, l'application n'envoie que les réponses. */
export async function cleanerTrainingSubmitAction(
  token: string,
  module: string,
  answers: Record<string, number>,
): Promise<{ error?: string; result?: TrainingResult }> {
  guard(token);
  if (!isModule(module)) return { error: "Module inconnu." };
  const before = (
    await agentClient().rpc("cleaner_training", { p_token: token })
  ).data as TrainingState | null;
  const { data, error } = await agentClient().rpc("cleaner_training_submit", {
    p_token: token,
    p_module: module,
    p_answers: answers,
  });
  if (error) return { error: agentMessage(error.message) };
  revalidatePath(base(token), "layout");
  const r = data as TrainingResult;
  await notifyTraining(before, module, r).catch(() => undefined);
  return { result: r };
}

/** Prévient la direction : certification obtenue (une seule fois) ou module raté. Un module déjà réussi qu'on repasse ne déclenche rien. */
async function notifyTraining(
  before: TrainingState | null,
  module: string,
  r: TrainingResult,
) {
  if (!mailConfigured() || !before || !isModule(module)) return;
  const to = process.env.MAIL_ADMIN ?? "contact@procleanempire.com",
    name = before.name ?? "Un nettoyeur",
    title = MODULES[module].title;
  if (r.certified && !before.certified_at) {
    await sendMail({
      to,
      subject: `Nettoyeur certifié — ${name}`,
      text: `${name} vient d'obtenir le certificat ProClean : dernier module « ${title} » réussi à ${r.score} %.\n\nSes ménages sont maintenant débloqués.\nDétail : CRM › Nettoyeurs.`,
    });
  } else if (!r.passed) {
    const tries = (before.modules[module]?.attempts ?? 0) + 1;
    await sendMail({
      to,
      subject: `Examen raté — ${name}`,
      text: `${name} a raté le module « ${title} » : ${r.score} % (${r.pass_mark} % demandés), essai n° ${tries}.\n\nIl ou elle peut repasser l'examen après avoir relu le cours.\nDétail : CRM › Nettoyeurs.`,
    });
  }
}

/** Le nettoyeur demande son virement : ses ménages validés non payés sont regroupés dans une facture numérotée, la direction est prévenue par e-mail. */
export async function cleanerRequestPayoutAction(token: string) {
  guard(token);
  const { data, error } = await agentClient().rpc("cleaner_request_payout", {
    p_token: token,
  });
  if (error) go(token, "/gains", "error", agentMessage(error.message));
  const r = data as {
    payout: string;
    invoice_no: string;
    amount: number;
    jobs: number;
    cleaner: string;
  };
  // Autofacture en PDF : dans la boîte de la direction et, si l'adresse Qonto est configurée, dans Qonto (Factures fournisseurs). Jamais bloquant pour le nettoyeur.
  await sendPayoutInvoice(createAdmin(), r.payout).catch((e) =>
    console.error("[autofacture] envoi en échec", e),
  );
  revalidatePath(base(token), "layout");
  go(
    token,
    `/factures/${r.payout}`,
    "ok",
    "Demande envoyée. Voici votre facture : vous serez payé par virement.",
  );
}

/** Démarre la vérification d'identité (pièce + selfie) chez Stripe Identity : la personne est envoyée sur la page sécurisée de Stripe, puis revient ici. */
export async function startIdentityAction(token: string) {
  guard(token);
  const { data, error } = await agentClient().rpc("cleaner_identity", {
    p_token: token,
  });
  if (error) go(token, "/identite", "error", agentMessage(error.message));
  const c = data as CleanerIdentity;
  if (c.status === "verifie" || c.status === "non_requis")
    go(token, "/identite", "ok", "Votre identité est déjà vérifiée.");
  let url: string | null = null;
  try {
    const s = await stripe<{ id: string; url: string }>(
      "POST",
      "/identity/verification_sessions",
      {
        type: "document",
        options: {
          document: {
            require_matching_selfie: true,
            require_live_capture: true,
            allowed_types: ["driving_license", "passport", "id_card"],
          },
        },
        metadata: { cleaner_id: c.id },
        provided_details: { email: c.email },
        return_url: `${origin()}${base(token, "/identite")}`,
      },
    );
    url = s.url;
    const saved = await agentClient().rpc("cleaner_identity_start", {
      p_token: token,
      p_session: s.id,
    });
    if (saved.error)
      throw new Error(
        `Session Stripe créée mais non enregistrée : ${saved.error.message}`,
      );
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error("[identité] Stripe Identity a refusé la session :", msg);
    url = null;
    if (mailConfigured())
      await sendMail({
        to: process.env.MAIL_ADMIN ?? "contact@procleanempire.com",
        subject: `Vérification d'identité bloquée — ${c.name}`,
        text: `${c.name} n'a pas pu démarrer la vérification d'identité.\n\nRéponse de Stripe : « ${msg} »\n\nVérifiez Stripe Identity (https://dashboard.stripe.com/identity/overview) et les journaux de l'application.\n\nService Facturation & Recouvrement — ProClean Empire`,
      }).catch(() => undefined);
    go(
      token,
      "/identite",
      "error",
      /identity|permission|activ/i.test(msg)
        ? "Le service de vérification est en cours d'activation : la direction vient d'être prévenue. Revenez dans quelques heures, rien d'autre à faire."
        : "Impossible de démarrer la vérification pour le moment. Réessayez dans quelques minutes.",
    );
  }
  if (url) redirect(url);
}

/** Prime « linge lavé » : le nettoyeur indique qu'il a lavé les draps lui-même. */
export async function cleanerLinenWashedAction(
  token: string,
  jobId: string,
  fd: FormData,
) {
  guard(token);
  const washed = fd.get("washed") === "1";
  const { error } = await agentClient().rpc("cleaner_linen_washed", {
    p_token: token,
    p_job: jobId,
    p_washed: washed,
  });
  if (error) go(token, "/missions", "error", agentMessage(error.message));
  revalidatePath(base(token), "layout");
  go(
    token,
    "/missions",
    "ok",
    washed
      ? "Prime linge ajoutée à ce ménage. Merci !"
      : "Prime linge retirée.",
  );
}

export async function cleanerProfileAction(token: string, fd: FormData) {
  guard(token);
  const postal = String(fd.get("postal_code") ?? "").replace(/\s/g, "");
  const radius = Math.round(Number(fd.get("radius_km") ?? 15));
  const address = String(fd.get("address_line") ?? "").trim(),
    city = String(fd.get("city") ?? "").trim();
  if (!/^\d{5}$/.test(postal))
    go(
      token,
      "/profil/adresse",
      "error",
      "Indiquez le code postal de votre adresse (5 chiffres).",
    );
  if (!(radius >= 1 && radius <= 100))
    go(
      token,
      "/profil/adresse",
      "error",
      "Le rayon doit être compris entre 1 et 100 km.",
    );
  const gl = Number(fd.get("gps_lat")),
    gg = Number(fd.get("gps_lng"));
  const gps =
    fd.get("gps_lat") &&
    fd.get("gps_lng") &&
    Number.isFinite(gl) &&
    Number.isFinite(gg) &&
    inFrance({ lat: gl, lng: gg })
      ? { lat: gl, lng: gg }
      : null;
  const pt = gps ?? (await geocode({ address, postal_code: postal, city }));
  // Le téléphone et l'IBAN ont leurs propres enregistrements : on reprend ici les valeurs actuelles pour ne rien changer.
  const cur = await agentClient().rpc("cleaner_overview", { p_token: token });
  if (cur.error)
    go(token, "/profil/adresse", "error", agentMessage(cur.error.message));
  const { error } = await agentClient().rpc("cleaner_update_profile2", {
    p_token: token,
    p_address: address,
    p_postal: postal,
    p_city: city,
    p_lat: pt?.lat ?? null,
    p_lng: pt?.lng ?? null,
    p_radius: radius,
    p_phone: String((cur.data as { phone?: string | null }).phone ?? ""),
    p_iban: null,
  });
  if (error) go(token, "/profil/adresse", "error", agentMessage(error.message));
  revalidatePath(base(token), "layout");
  go(
    token,
    "/profil/adresse",
    "ok",
    pt
      ? gps
        ? "Profil enregistré avec votre position GPS : vous voyez les ménages dans votre rayon."
        : "Profil enregistré : vous voyez les ménages dans votre rayon."
      : "Profil enregistré. Votre adresse n'a pas pu être localisée : vous voyez les ménages de votre département.",
  );
}

/** Contact : le téléphone s'enregistre seul. */
export async function cleanerPhoneAction(token: string, fd: FormData) {
  guard(token);
  const { error } = await agentClient().rpc("cleaner_update_phone", {
    p_token: token,
    p_phone: String(fd.get("phone") ?? ""),
  });
  if (error)
    go(token, "/profil/telephone", "error", agentMessage(error.message));
  revalidatePath(base(token), "layout");
  go(token, "/profil/telephone", "ok", "Téléphone enregistré.");
}

/** Linge : le nettoyeur indique s'il peut laver du linge en laverie automatique ; la direction le voit dans le CRM. */
export async function cleanerLinenPrefAction(token: string, fd: FormData) {
  guard(token);
  const { error } = await agentClient().rpc("cleaner_set_linen", {
    p_token: token,
    p_ok: fd.get("lave_linge") === "on",
    p_note: String(fd.get("note") ?? ""),
  });
  if (error) go(token, "/profil/linge", "error", agentMessage(error.message));
  revalidatePath(base(token), "layout");
  go(token, "/profil/linge", "ok", "Enregistré.");
}

/** Paiement : l'IBAN s'enregistre seul. */
export async function cleanerIbanAction(token: string, fd: FormData) {
  guard(token);
  const iban = String(fd.get("iban") ?? "").trim();
  if (!ibanValid(iban))
    go(
      token,
      "/profil/iban",
      "error",
      "Cet IBAN n'est pas valide : vérifiez les chiffres.",
    );
  const { error } = await agentClient().rpc("cleaner_update_iban", {
    p_token: token,
    p_iban: iban,
  });
  if (error) go(token, "/profil/iban", "error", agentMessage(error.message));
  revalidatePath(base(token), "layout");
  go(token, "/profil/iban", "ok", "IBAN enregistré.");
}

/** Photo de profil (JPEG carré réduit par le téléphone) ; chaîne vide = retirer la photo. */
export async function cleanerAvatarAction(
  token: string,
  b64: string,
): Promise<{ ok: boolean; error?: string }> {
  guard(token);
  if (b64.length > 220_000 || !/^[A-Za-z0-9+/=]*$/.test(b64))
    return { ok: false, error: "Photo trop lourde ou illisible." };
  const { error } = await agentClient().rpc("cleaner_set_avatar", {
    p_token: token,
    p_b64: b64,
  });
  if (error)
    return {
      ok: false,
      error: /PHOTO_TROP_LOURDE/.test(error.message)
        ? "Photo trop lourde."
        : /PHOTO_FORMAT/.test(error.message)
          ? "Format de photo non accepté."
          : agentMessage(error.message),
    };
  revalidatePath(base(token), "layout");
  return { ok: true };
}

/** Bouton En ligne / Hors ligne. */
export async function cleanerOnlineAction(
  token: string,
  online: boolean,
): Promise<{ ok: boolean; error?: string }> {
  if (!isToken(token)) return { ok: false, error: "Lien invalide." };
  const { error } = await agentClient().rpc("cleaner_set_online", {
    p_token: token,
    p_online: online,
  });
  if (error) return { ok: false, error: agentMessage(error.message) };
  revalidatePath(base(token), "layout");
  return { ok: true };
}

/** Position en direct (application ouverte). */
export async function cleanerPingAction(
  token: string,
  lat: number,
  lng: number,
  mode?: string,
): Promise<{ dist_m: number | null; eta_minutes: number | null } | null> {
  const r = await tripPing(
    token,
    lat,
    lng,
    mode === "transports" ? "transports" : "voiture",
  );
  return r ? { dist_m: r.dist_m ?? null, eta_minutes: r.eta_minutes } : null;
}

/** Suivi en direct pour le client qui a réservé (lien de suivi). */
export async function bookingLiveAction(token: string): Promise<LiveJob[]> {
  if (!isToken(token)) return [];
  const { data, error } = await agentClient().rpc("booking_live", {
    p_token: token,
  });
  return error || !data ? [] : [data as LiveJob];
}

/** Suivi en direct pour le propriétaire ou la conciergerie (lien privé). */
export async function partnerLiveAction(token: string): Promise<LiveJob[]> {
  if (!isToken(token)) return [];
  const { data, error } = await agentClient().rpc("partner_live", {
    p_secret: token,
  });
  return error ? [] : ((data ?? []) as LiveJob[]);
}

/** Factures du client, avec l'adresse de paiement signée quand le paiement en ligne est ouvert. Rien si la lecture échoue. */
export async function partnerInvoicesAction(token: string): Promise<ClientInvoice[] | null> {
  if (!isToken(token)) return null;
  const { data, error } = await agentClient().rpc("partner_invoices", { p_secret: token });
  if (error) return null;
  const r = data as { online: boolean; invoices: Omit<ClientInvoice, "pay">[] };
  return r.invoices.map((i) => ({ ...i, pay: i.processing ? null : invoicePayUrl({ id: i.id, status: i.status, remaining: Number(i.remaining), reserved: false, enabled: r.online }) }));
}

export type CleanerTrip = {
  job: string;
  title: string;
  city: string | null;
  start: string;
  started: boolean;
  eta_at: string | null;
  eta_minutes: number | null;
  has_dest: boolean;
};
/** Le ménage du jour à rejoindre (bouton « Je pars »). */
export async function cleanerTripAction(
  token: string,
): Promise<CleanerTrip | null> {
  if (!isToken(token)) return null;
  const { data, error } = await agentClient().rpc("cleaner_trip", {
    p_token: token,
  });
  return error ? null : ((data as CleanerTrip | null) ?? null);
}

/** Abonnement aux notifications de ce téléphone. */
export async function cleanerPushAction(
  token: string,
  sub: { endpoint: string; p256dh: string; auth: string },
): Promise<{ ok: boolean }> {
  if (!isToken(token)) return { ok: false };
  const { error } = await agentClient().rpc("cleaner_push_subscribe", {
    p_token: token,
    p_endpoint: sub.endpoint,
    p_p256dh: sub.p256dh,
    p_auth: sub.auth,
  });
  return { ok: !error };
}

/** Aller travailler dans une zone de demande : le centre de travail devient cette zone. */
export async function cleanerZoneAction(
  token: string,
  postal: string,
  city: string,
) {
  guard(token);
  const pt = await geocode({ postal_code: postal, city });
  const { error } = await agentClient().rpc("cleaner_set_zone", {
    p_token: token,
    p_postal: postal,
    p_city: city,
    p_lat: pt?.lat ?? null,
    p_lng: pt?.lng ?? null,
  });
  if (error) go(token, "/demandes", "error", agentMessage(error.message));
  revalidatePath(base(token), "layout");
  go(token, "/demandes", "ok", `Vous travaillez maintenant autour de ${city}.`);
}

/** Livreur de linge : avancer une tournée (« Je pars », « Fait » avec le nombre de parures, « Je ne peux plus »). */
export async function courierRunAction(
  token: string,
  runId: string,
  status: "en_route" | "fait" | "a_faire",
  fd?: FormData,
) {
  if (!isToken(token)) redirect("/nettoyeur");
  const back = (kind: "ok" | "error", msg: string): never =>
    redirect(`/linge/${token}?${kind}=${encodeURIComponent(msg)}`);
  const raw = fd?.get("sets"),
    sets =
      raw != null && String(raw).trim() !== "" ? Math.round(Number(raw)) : null;
  if (sets != null && !(sets >= 0 && sets <= 50))
    back("error", "Nombre de parures entre 0 et 50.");
  const { error } = await agentClient().rpc("courier_run_update", {
    p_token: token,
    p_run: runId,
    p_status: status,
    p_sets: sets,
  });
  if (error) back("error", agentMessage(error.message));
  revalidatePath(`/linge/${token}`);
  back(
    "ok",
    status === "en_route"
      ? "C'est noté : le nettoyeur voit que vous arrivez. Gardez cette page ouverte pour partager votre position."
      : status === "fait"
        ? "Merci, c'est enregistré : le stock du logement est à jour."
        : "Tournée libérée pour un autre livreur.",
  );
}

/** Position du livreur en route (page ouverte). */
export async function courierPingAction(
  token: string,
  lat: number,
  lng: number,
): Promise<void> {
  if (!isToken(token) || !Number.isFinite(lat) || !Number.isFinite(lng)) return;
  await agentClient().rpc("courier_ping", {
    p_token: token,
    p_lat: lat,
    p_lng: lng,
  });
}

const SIGNUP = "/nettoyeur/inscription";
const fail = (msg: string): never =>
  redirect(`${SIGNUP}?error=${encodeURIComponent(msg)}`);

/** Inscription publique et accès immédiat : le SIRET est contrôlé dans l'annuaire officiel, l'adresse est localisée, le lien personnel est créé et envoyé. */
export async function cleanerSignupAction(fd: FormData) {
  if (String(fd.get("website") ?? "") !== "") redirect(`${SIGNUP}?ok=1`); // piège anti-robot : champ invisible
  const name = String(fd.get("full_name") ?? "").trim(),
    email = String(fd.get("email") ?? "")
      .trim()
      .toLowerCase();
  const siret = String(fd.get("siret") ?? "").replace(/\s/g, ""),
    postal = String(fd.get("postal_code") ?? "").replace(/\s/g, "");
  const radius = Math.round(Number(fd.get("radius_km") ?? 15)),
    address = String(fd.get("address_line") ?? "").trim(),
    city = String(fd.get("city") ?? "").trim();
  if (name.length < 2 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))
    fail("Indiquez votre nom et une adresse e-mail valide.");
  const noSiret = siret === ""; // pas encore d'entreprise : compte créé, en attente du SIRET
  if (!noSiret && !siretValid(siret))
    fail(
      "Le SIRET doit comporter 14 chiffres valides. Pas encore de SIRET ? Laissez la case vide : nous vous guidons pour créer votre entreprise.",
    );
  if (!/^\d{5}$/.test(postal))
    fail("Indiquez le code postal de votre adresse (5 chiffres).");
  if (!(radius >= 1 && radius <= 100))
    fail("Le rayon doit être compris entre 1 et 100 km.");
  const check = noSiret ? { status: "sans" as const } : await checkSiret(siret);
  if (check.status === "cesse")
    fail(
      "Ce SIRET correspond à une activité cessée. Vérifiez-le ou créez une nouvelle activité.",
    );
  if (check.status === "inconnu")
    fail(
      "Ce SIRET n'existe pas dans l'annuaire officiel des entreprises : vérifiez les chiffres.",
    );
  const verified = check.status === "actif"; // annuaire indisponible : la demande attend la validation du patron
  const pt = await geocode({ address, postal_code: postal, city });
  const token = randomBytes(32).toString("hex");
  const a = automationClient();
  const { data, error } = await a.rpc("automation_cleaner_register", {
    p_secret: automationSecret(),
    p_token_hash: sha(token),
    p: {
      full_name: name,
      email,
      phone: String(fd.get("phone") ?? ""),
      siret,
      statut_pro: String(fd.get("statut_pro") ?? ""),
      postal_code: postal,
      city,
      address_line: address,
      lat: pt?.lat ?? null,
      lng: pt?.lng ?? null,
      radius_km: radius,
      verified,
    },
  });
  if (error) fail(agentMessage(error.message));
  if (data === "deja") {
    await sendNewLink(email);
    redirect(`${SIGNUP}?ok=lien`);
  }
  const admin = process.env.MAIL_ADMIN ?? "contact@procleanempire.com";
  if (noSiret && data !== "sans_siret")
    fail(
      "Votre demande est enregistrée, mais l'inscription sans SIRET n'est pas encore ouverte. Nous vous recontactons par e-mail.",
    );
  if (data === "sans_siret") {
    const url = `${origin()}/nettoyeur/attente/${token}`;
    if (mailConfigured()) {
      await sendMail({
        to: email,
        subject: "ProClean Empire — créez votre entreprise pour commencer",
        text: `Bonjour ${name.split(" ")[0]},\n\nVotre compte est créé. Il vous manque un numéro SIRET pour recevoir des ménages : il s'obtient en créant votre auto-entreprise (quelques jours).\n\nVotre page de suivi : ${url}\nVous y trouvez les liens pour créer votre entreprise, puis la case pour saisir votre SIRET. Votre compte s'active dès que le SIRET est vérifié.\n\nProClean Empire`,
      }).catch(() => undefined);
      await sendMail({
        to: admin,
        subject: "Nouveau nettoyeur inscrit sans SIRET",
        text: `${name} (${email}) s'est inscrit(e) sans SIRET : compte en attente jusqu'à la création de son entreprise.\nSuivi : CRM › Nettoyeurs › Inscriptions.`,
      }).catch(() => undefined);
    }
    redirect(`/nettoyeur/attente/${token}?nouveau=1`);
  }
  if (data === "actif") {
    const url = `${origin()}/nettoyeur/${token}`;
    if (mailConfigured()) {
      await sendMail({
        to: email,
        subject: "Bienvenue chez ProClean Empire — votre lien personnel",
        text: `Bonjour ${name.split(" ")[0]},\n\nVotre compte est actif : votre SIRET a été vérifié.\n\nVotre lien personnel : ${url}\n\nGardez-le pour vous et ajoutez-le à l'écran d'accueil de votre téléphone : vous y voyez les ménages Airbnb disponibles autour de chez vous (rayon de ${radius} km) et vous les acceptez en un geste. Dans Profil, ajoutez votre IBAN pour être payé.\n\nÀ bientôt,\nProClean Empire`,
      }).catch(() => undefined);
      await sendMail({
        to: admin,
        subject: "Nouveau nettoyeur inscrit",
        text: `${name} (${email}) s'est inscrit(e) : SIRET ${siret} vérifié, rayon ${radius} km autour de ${postal}${city ? ` ${city}` : ""}${pt ? "" : " (adresse non localisée : département seulement)"}.\nSuivi : CRM › Nettoyeurs › Nettoyeurs.`,
      }).catch(() => undefined);
    }
    cookies().set("cleaner_welcome", url, {
      httpOnly: true,
      secure: true,
      sameSite: "strict",
      path: "/nettoyeur/inscription",
      maxAge: 600,
    });
    redirect(`${SIGNUP}?ok=actif`);
  }
  if (mailConfigured())
    await sendMail({
      to: admin,
      subject: "Inscription de nettoyeur à valider",
      text: `${name} (${email}) demande à rejoindre les nettoyeurs ; l'annuaire des entreprises n'a pas répondu : SIRET ${siret} à vérifier.\nÀ valider dans le CRM : Nettoyeurs › Inscriptions.`,
    }).catch(() => undefined);
  redirect(`${SIGNUP}?ok=attente`);
}

/** Compte en attente : la personne saisit son SIRET une fois son entreprise créée. Vérifié dans l'annuaire officiel = compte actif tout de suite. */
export async function cleanerSiretAction(token: string, fd: FormData) {
  guard(token);
  const back = (kind: "ok" | "error", msg: string): never =>
    redirect(`/nettoyeur/attente/${token}?${kind}=${encodeURIComponent(msg)}`);
  const siret = String(fd.get("siret") ?? "").replace(/\s/g, "");
  if (!siretValid(siret))
    back(
      "error",
      "Le SIRET comporte 14 chiffres. Vous le trouvez sur le document reçu après la création de votre entreprise.",
    );
  const check = await checkSiret(siret);
  if (check.status === "cesse")
    back("error", "Ce SIRET correspond à une activité cessée.");
  if (check.status === "inconnu")
    back(
      "error",
      "Ce SIRET n'apparaît pas encore dans l'annuaire officiel. Après une création, il faut parfois attendre quelques jours : réessayez plus tard.",
    );
  const { data, error } = await automationClient().rpc(
    "automation_cleaner_set_siret",
    {
      p_secret: automationSecret(),
      p_token: token,
      p_siret: siret,
      p_verified: check.status === "actif",
    },
  );
  if (error) back("error", agentMessage(error.message));
  if (data === "actif") redirect(`/nettoyeur/${token}`);
  back(
    "ok",
    "SIRET enregistré. L'annuaire officiel ne répond pas en ce moment : nous le vérifions à la main et activons votre compte très vite.",
  );
}

async function sendNewLink(email: string) {
  const token = randomBytes(32).toString("hex");
  const { data } = await automationClient().rpc("automation_cleaner_new_link", {
    p_secret: automationSecret(),
    p_email: email,
    p_token_hash: sha(token),
  });
  if (typeof data === "string" && data !== "trop_tot" && mailConfigured()) {
    await sendMail({
      to: email,
      subject: "Votre nouveau lien ProClean Empire",
      text: `Bonjour ${data.split(" ")[0]},\n\nVoici votre nouveau lien personnel (l'ancien ne fonctionne plus) :\n${origin()}/nettoyeur/${token}\n\nGardez-le pour vous.\n\nProClean Empire`,
    }).catch(() => undefined);
  }
}

/** « J'ai perdu mon lien » : un nouveau lien part à l'adresse du compte (réponse identique que le compte existe ou non). */
export async function cleanerRecoverAction(fd: FormData) {
  if (String(fd.get("website") ?? "") === "") {
    const email = String(fd.get("email") ?? "")
      .trim()
      .toLowerCase();
    if (/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) await sendNewLink(email);
  }
  redirect(`${SIGNUP}?ok=lien`);
}

const KIND_LABEL: Record<string, string> = {
  studio: "Studio",
  t2: "2 pièces",
  t3: "3 pièces",
  maison: "Maison",
};

/** Réservation publique d'un ménage : enregistrée « en attente » ; le patron accepte avant qu'un nettoyeur soit proposé. Accusé de réception par e-mail. */
export async function bookCleaningAction(fd: FormData) {
  if (String(fd.get("website") ?? "") !== "") redirect("/reserver?ok=1");
  const p = {
    name: String(fd.get("name") ?? ""),
    email: String(fd.get("email") ?? ""),
    phone: String(fd.get("phone") ?? ""),
    address: String(fd.get("address") ?? ""),
    postal_code: String(fd.get("postal_code") ?? "").replace(/\s/g, ""),
    city: String(fd.get("city") ?? ""),
    job_date: String(fd.get("job_date") ?? ""),
    kind: String(fd.get("kind") ?? ""),
    note: String(fd.get("note") ?? ""),
    access_notes: String(fd.get("access_notes") ?? ""),
  };
  // Réservation avec lien de suivi ; tant que la base n'a pas la mise à jour 0069, on enregistre comme avant (sans lien).
  let res = await agentClient().rpc("book_cleaning_tracked", { p });
  if (res.error?.code === "PGRST202")
    res = await agentClient().rpc("book_cleaning", { p });
  if (res.error)
    redirect(
      `/reserver?error=${encodeURIComponent(agentMessage(res.error.message))}`,
    );
  const link = trackUrl(typeof res.data === "string" ? res.data : null);
  const track = link ? `\n\nSuivez votre demande à tout moment :\n${link}` : "";
  if (mailConfigured()) {
    const day = new Date(p.job_date + "T12:00:00Z").toLocaleDateString(
      "fr-FR",
      { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" },
    );
    await sendMail({
      to: p.email,
      subject: "Votre demande de ménage est bien reçue — ProClean Empire",
      text: `Bonjour ${p.name.split(" ")[0]},\n\nNous avons bien reçu votre demande de ménage (${KIND_LABEL[p.kind] ?? p.kind}) le ${day} à ${p.city}.\n\nNous la validons et vous confirmons le créneau (entre 11 h et 14 h) par e-mail très vite. Le paiement se fait après le ménage, sur facture.${track}\n\nÀ bientôt,\nProClean Empire`,
    }).catch(() => undefined);
    await sendMail({
      to: process.env.MAIL_ADMIN ?? "contact@procleanempire.com",
      subject: "Nouvelle réservation de ménage",
      text: `${p.name} (${p.email}) demande un ménage ${KIND_LABEL[p.kind] ?? p.kind} le ${p.job_date} à ${p.city}.\nÀ accepter dans le CRM : Nettoyeurs › Réservations.`,
    }).catch(() => undefined);
  }
  // Demande simple et réglage activé : acceptée tout de suite (sinon elle attend le patron, comme avant).
  await autoAcceptBookings().catch(() => undefined);
  redirect(
    link
      ? `/suivi/menage/${link.split("/").pop()}?nouveau=1`
      : "/reserver?ok=1",
  );
}

/** Depuis la page de suivi : le client note son ménage (une fois, quand il est terminé). */
export async function bookingRateAction(token: string, fd: FormData) {
  if (!isToken(token)) redirect("/reserver");
  const { error } = await agentClient().rpc("booking_rate", {
    p_token: token,
    p_rating: Number(fd.get("rating") ?? 0),
    p_comment: String(fd.get("comment") ?? ""),
  });
  revalidatePath(`/suivi/menage/${token}`);
  redirect(
    `/suivi/menage/${token}${error ? `?erreur=${encodeURIComponent(agentMessage(error.message))}` : "?merci=1"}`,
  );
}

// ───────────── Espace conciergerie (lien privé) ─────────────
const pBack = (
  t: string,
  kind: "ok" | "error",
  msg: string,
  v = "logements",
): never =>
  redirect(`/partenaire/${t}?v=${v}&${kind}=${encodeURIComponent(msg)}`);

/** La conciergerie ajoute ou modifie un de ses logements : nom, adresse, accès, lien de calendrier (vérifié ici). Le tarif reste fixé par ProClean. */
export async function partnerSaveListingAction(
  token: string,
  id: string | null,
  fd: FormData,
) {
  if (!isToken(token)) redirect("/nettoyeur");
  const ical = String(fd.get("ical_url") ?? "").trim();
  let url = "";
  if (ical) {
    const c = checkIcalUrl(ical);
    if (!c.ok) pBack(token, "error", c.reason);
    else url = c.url;
  }
  const p = {
    name: String(fd.get("name") ?? ""),
    address: String(fd.get("address") ?? ""),
    postal_code: String(fd.get("postal_code") ?? "").replace(/\s/g, ""),
    city: String(fd.get("city") ?? ""),
    access_notes: String(fd.get("access_notes") ?? ""),
    platform: String(fd.get("platform") ?? "autre"),
    ical_url: url,
    keep_ical: !!id && !url && fd.get("remove_ical") !== "on",
    checkout_time: String(fd.get("checkout_time") ?? ""),
  };
  const { error } = await agentClient().rpc("partner_save_listing", {
    p_secret: token,
    p_id: id,
    p,
  });
  if (error) pBack(token, "error", agentMessage(error.message));
  if (!id && mailConfigured())
    await sendMail({
      to: process.env.MAIL_ADMIN ?? "contact@procleanempire.com",
      subject: "Nouveau logement ajouté par une conciergerie",
      text: `Le logement « ${p.name} » (${p.postal_code} ${p.city}) vient d'être ajouté depuis l'espace conciergerie.\n\nIl lui manque le tarif du ménage : sans tarif, aucun ménage n'est publié.\nÀ compléter : CRM › Conciergerie.`,
    }).catch(() => undefined);
  revalidatePath(`/partenaire/${token}`);
  pBack(
    token,
    "ok",
    id
      ? "Logement enregistré."
      : "Logement ajouté. ProClean fixe le tarif du ménage, puis les ménages se créent tout seuls à chaque départ.",
  );
}

export async function partnerLinenAction(
  token: string,
  listing: string,
  fd: FormData,
) {
  if (!isToken(token)) redirect("/nettoyeur");
  const n = Math.round(Number(fd.get("clean")));
  if (!(n >= 0 && n <= 200))
    pBack(token, "error", "Nombre de parures entre 0 et 200.", "linge");
  const { error } = await agentClient().rpc("partner_set_linen", {
    p_secret: token,
    p_listing: listing,
    p_clean: n,
  });
  if (error) pBack(token, "error", agentMessage(error.message));
  revalidatePath(`/partenaire/${token}`);
  pBack(token, "ok", "Stock de linge propre mis à jour.", "linge");
}

export async function partnerRoomsAction(
  token: string,
  listing: string,
  fd: FormData,
) {
  if (!isToken(token)) redirect("/nettoyeur");
  const rooms = String(fd.get("rooms") ?? "")
    .split("\n")
    .map((x) => x.trim())
    .filter(Boolean)
    .slice(0, 20);
  const { error } = await agentClient().rpc("partner_set_rooms", {
    p_secret: token,
    p_listing: listing,
    p_rooms: rooms,
  });
  if (error) pBack(token, "error", agentMessage(error.message));
  revalidatePath(`/partenaire/${token}`);
  pBack(
    token,
    "ok",
    rooms.length
      ? "Pièces enregistrées : le nettoyeur photographiera chacune, avant et après."
      : "Liste vidée : les pièces du guide ou la liste standard seront utilisées.",
  );
}

/** Points d'attention ajoutés par le propriétaire ou la conciergerie (un par ligne) : le guide existant est conservé. */
export async function partnerAttentionAction(
  token: string,
  listing: string,
  fd: FormData,
) {
  if (!isToken(token)) redirect("/nettoyeur");
  const attention = String(fd.get("attention") ?? "")
    .split("\n")
    .map((x) => x.trim().slice(0, 160))
    .filter(Boolean)
    .slice(0, 8);
  const c = agentClient();
  const cur = await c.rpc("partner_guide", {
    p_secret: token,
    p_listing: listing,
  });
  if (cur.error) pBack(token, "error", agentMessage(cur.error.message));
  const g = (cur.data as { summary?: string; rooms?: unknown[] } | null) ?? {
    summary: "",
    rooms: [],
  };
  const up = await c.rpc("partner_set_guide", {
    p_secret: token,
    p_listing: listing,
    p_guide: { summary: g.summary ?? "", rooms: g.rooms ?? [], attention },
  });
  if (up.error) pBack(token, "error", agentMessage(up.error.message));
  revalidatePath(`/partenaire/${token}`);
  pBack(
    token,
    "ok",
    attention.length
      ? "Points d'attention enregistrés : le nettoyeur et l'IA en tiennent compte."
      : "Points d'attention retirés.",
  );
}

/** Référence du logement : l'IA rédige le guide de ménage à partir des images envoyées par la conciergerie. */
export async function partnerAnalyzeAction(token: string, listing: string) {
  if (!isToken(token)) redirect("/nettoyeur");
  const c = agentClient();
  const { data, error } = await c.rpc("partner_ref_for_analysis", {
    p_secret: token,
    p_listing: listing,
  });
  if (error) pBack(token, "error", agentMessage(error.message));
  const d = data as { name: string; photos: Img[] };
  if (!d.photos.length)
    pBack(
      token,
      "error",
      "Ajoutez d'abord des photos ou une vidéo du logement propre.",
    );
  const r = await analyzeReference(d.photos, d.name);
  if (!r.report)
    pBack(
      token,
      "error",
      "Le guide n'a pas pu être rédigé pour le moment. ProClean est prévenu ; réessayez plus tard.",
    );
  const up = await c.rpc("partner_set_guide", {
    p_secret: token,
    p_listing: listing,
    p_guide: r.report,
  });
  if (up.error) pBack(token, "error", agentMessage(up.error.message));
  revalidatePath(`/partenaire/${token}`);
  pBack(
    token,
    "ok",
    "Guide de ménage rédigé : les nettoyeurs le verront et leurs photos seront comparées à votre référence.",
  );
}

/** Clé d'API : générée ici, affichée une seule fois. Une nouvelle clé remplace l'ancienne. */
export async function partnerApiKeyAction(token: string) {
  if (!isToken(token)) redirect("/nettoyeur");
  const key = `pk_${randomBytes(24).toString("hex")}`;
  const { error } = await agentClient().rpc("partner_set_api_key", {
    p_secret: token,
    p_key_hash: sha(key),
  });
  if (error) pBack(token, "error", agentMessage(error.message));
  cookies().set("partner_key", key, {
    httpOnly: true,
    secure: true,
    sameSite: "strict",
    path: `/partenaire/${token}`,
    maxAge: 180,
  });
  revalidatePath(`/partenaire/${token}`);
  pBack(
    token,
    "ok",
    "Clé créée : copiez-la maintenant, elle ne sera plus affichée.",
    "api",
  );
}

// ───────────── Connexion unique (e-mail + code) ─────────────
const LOGIN = "/connexion";
type Space = {
  kind: "nettoyeur" | "attente" | "agent" | "linge" | "partenaire" | "gestion";
  label: string;
  path: string;
};
type Role = { kind: Space["kind"]; id: string | null; label: string };

/** Ouvre les espaces d'une personne sur cet appareil (un jeton par espace) et les mémorise à côté de ceux déjà connus. */
async function openSpaces(email: string, roles: Role[]): Promise<never> {
  const a = automationClient(),
    secret = automationSecret();
  const spaces: Space[] = [];
  for (const r of roles.slice(0, 8)) {
    if (r.kind === "gestion") {
      spaces.push({ kind: "gestion", label: r.label, path: "/" });
      continue;
    }
    const token = randomBytes(32).toString("hex");
    const { error } = await a.rpc("automation_issue_token", {
      p_secret: secret,
      p_kind: r.kind,
      p_subject: r.id,
      p_token_hash: sha(token),
    });
    if (!error)
      spaces.push({
        kind: r.kind,
        label: r.label,
        path:
          r.kind === "attente"
            ? `/nettoyeur/attente/${token}`
            : `/${r.kind}/${token}`,
      });
  }
  const jar = cookies();
  // L'appareil garde les espaces déjà mémorisés : une autre adresse en ajoute, elle ne remplace pas.
  let kept: Space[] = [];
  try {
    const v = JSON.parse(jar.get("pc_spaces")?.value ?? "null") as {
      spaces?: Space[];
    } | null;
    kept = (v?.spaces ?? []).filter(
      (k) =>
        !spaces.some(
          (n) =>
            (n.kind === k.kind ||
              (n.kind === "nettoyeur" && k.kind === "attente")) &&
            n.label === k.label,
        ),
    );
  } catch {
    kept = [];
  }
  jar.delete({ name: "pc_login_email", path: LOGIN });
  jar.set(
    "pc_spaces",
    JSON.stringify({ email, spaces: [...spaces, ...kept].slice(0, 12) }),
    {
      httpOnly: true,
      secure: true,
      sameSite: "lax",
      path: LOGIN,
      maxAge: 60 * 86400,
    },
  );
  return redirect(
    spaces.length === 1 && spaces[0]!.kind !== "gestion" && !kept.length
      ? spaces[0]!.path
      : `${LOGIN}?choisir=1`,
  );
}
const codeHash = (email: string, code: string) => sha(`${email}:${code}`);
const validMail = (e: string) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e);

/** Étape 1 : l'adresse e-mail. Un code à 6 chiffres part par e-mail si l'adresse a au moins un espace. La réponse est la même dans tous les cas. */
export async function loginStartAction(fd: FormData) {
  if (String(fd.get("website") ?? "") !== "") redirect(LOGIN);
  const email = String(fd.get("email") ?? "")
    .trim()
    .toLowerCase();
  if (!validMail(email))
    redirect(
      `${LOGIN}?error=${encodeURIComponent("Indiquez une adresse e-mail valide.")}`,
    );
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  let sent = "aucun";
  try {
    const { data } = await automationClient().rpc("automation_login_start", {
      p_secret: automationSecret(),
      p_email: email,
      p_code_hash: codeHash(email, code),
    });
    sent = String(data ?? "aucun");
  } catch {
    /* même réponse */
  }
  if (sent === "envoye" && mailConfigured()) {
    await sendMail({
      to: email,
      subject: `${code} — votre code ProClean`,
      text: `Votre code de connexion ProClean : ${code}\n\nIl est valable 10 minutes. Si vous n'avez pas demandé ce code, ignorez ce message.\n\nProClean Empire`,
    }).catch(() => undefined);
  }
  cookies().set("pc_login_email", email, {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: LOGIN,
    maxAge: 900,
  });
  redirect(
    `${LOGIN}?etape=code${sent === "trop" ? `&error=${encodeURIComponent("Trop de demandes : réessayez dans une heure, ou utilisez le dernier code reçu.")}` : ""}`,
  );
}

/** Étape 2 : le code. S'il est bon, cet appareil reçoit un jeton pour chacun des espaces de la personne. */
export async function loginVerifyAction(fd: FormData) {
  const email = cookies().get("pc_login_email")?.value ?? "";
  const code = String(fd.get("code") ?? "").replace(/\D/g, "");
  if (!validMail(email)) redirect(LOGIN);
  if (code.length !== 6)
    redirect(
      `${LOGIN}?etape=code&error=${encodeURIComponent("Le code comporte 6 chiffres.")}`,
    );
  const pass = String(fd.get("password") ?? "");
  if (pass && !passwordOk(pass))
    redirect(
      `${LOGIN}?etape=code&error=${encodeURIComponent("Le mot de passe doit faire au moins 8 caractères (ou laissez la case vide).")}`,
    );
  const a = automationClient(),
    secret = automationSecret();
  const { data } = await a.rpc("automation_login_verify", {
    p_secret: secret,
    p_email: email,
    p_code_hash: codeHash(email, code),
  });
  const roles = (data ?? null) as Role[] | null;
  if (!roles || !roles.length)
    redirect(
      `${LOGIN}?etape=code&error=${encodeURIComponent("Code incorrect ou expiré. Vérifiez-le, ou demandez-en un nouveau.")}`,
    );
  // Le code vient de prouver que l'adresse est bien la sienne : c'est le seul moment où un mot de passe peut être créé ou changé.
  if (pass)
    await a.rpc("automation_password_set", {
      p_secret: secret,
      p_email: email,
      p_hash: hashPassword(pass),
    });
  await openSpaces(email, roles!);
}

/** Connexion avec un mot de passe : celui choisi après un code (nettoyeur, agent, livreur, conciergerie), ou celui de l'espace de gestion et de l'espace comptable. */
export async function loginPasswordAction(fd: FormData) {
  const bad = (): never =>
    redirect(
      `${LOGIN}?mode=mdp&error=${encodeURIComponent("E-mail ou mot de passe incorrect. Après 5 erreurs, la connexion par mot de passe est bloquée 15 minutes : utilisez alors le code par e-mail.")}`,
    );
  if (String(fd.get("website") ?? "") !== "") redirect(LOGIN);
  const email = String(fd.get("email") ?? "")
      .trim()
      .toLowerCase(),
    pass = String(fd.get("password") ?? "");
  if (!validMail(email) || !pass) bad();
  const a = automationClient(),
    secret = automationSecret();
  let roles: Role[] | null = null;
  try {
    const { data: stored } = await a.rpc("automation_password_get", {
      p_secret: secret,
      p_email: email,
    });
    if (typeof stored === "string") {
      const { data } = await a.rpc("automation_password_result", {
        p_secret: secret,
        p_email: email,
        p_ok: verifyPassword(pass, stored),
      });
      roles = (data ?? null) as Role[] | null;
    }
  } catch {
    roles = null;
  }
  const field = (roles ?? []).filter((r) => r.kind !== "gestion");
  if (field.length) await openSpaces(email, field);
  // Espace de gestion et espace comptable : leur propre mot de passe.
  const { error } = await createClient().auth.signInWithPassword({
    email,
    password: pass,
  });
  if (error) bad();
  redirect("/");
}

/** Déconnexion de cet appareil : ses jetons cessent de fonctionner. */
export async function logoutAction() {
  const jar = cookies();
  try {
    const v = JSON.parse(jar.get("pc_spaces")?.value ?? "null") as {
      spaces?: Space[];
    } | null;
    const hashes = (v?.spaces ?? [])
      .map((s) => /^\/[a-z]+\/([0-9a-f]{64})$/.exec(s.path)?.[1])
      .filter((t): t is string => !!t)
      .map(sha);
    if (hashes.length)
      await automationClient().rpc("automation_revoke_tokens", {
        p_secret: automationSecret(),
        p_hashes: hashes,
      });
  } catch {
    /* on déconnecte quand même */
  }
  jar.delete({ name: "pc_spaces", path: LOGIN });
  jar.delete({ name: "pc_login_email", path: LOGIN });
  redirect(`${LOGIN}?bye=1`);
}

/* ───────── Messagerie par ménage, signalement de problème, avis ───────── */
const siteUrl = () =>
  `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL ?? "proclean-crm.vercel.app"}`;
const adminTo = () => process.env.MAIL_ADMIN ?? "contact@procleanempire.com";
const clientEmail = async (clientId: string | null) => {
  if (!clientId || !process.env.SUPABASE_SERVICE_ROLE_KEY) return null;
  const { data } = await createAdmin()
    .from("clients")
    .select("email")
    .eq("id", clientId)
    .maybeSingle();
  return (data?.email as string | null) ?? null;
};
const back = (path: string, kind: "ok" | "error", msg: string): never =>
  redirect(`${path}?${kind}=${encodeURIComponent(msg)}`);

export async function cleanerPostMessageAction(
  token: string,
  jobId: string,
  fd: FormData,
) {
  guard(token);
  const path = base(token, `/menage/${jobId}`);
  const body = String(fd.get("body") ?? "").trim();
  if (!body) return back(path, "error", "Écrivez un message.");
  const { data, error } = await agentClient().rpc("cleaner_post_message", {
    p_token: token,
    p_job: jobId,
    p_body: body,
  });
  if (error) return back(path, "error", agentMessage(error.message));
  const r = data as { title: string; client_id: string | null; name: string };
  if (mailConfigured()) {
    const text = `${r.name} a écrit à propos de « ${r.title} » :\n\n${body}\n\n(Répondez depuis votre espace ProClean.)`;
    await sendMail({
      to: adminTo(),
      subject: `Message du nettoyeur — ${r.title}`,
      text,
    }).catch(() => undefined);
    const to = await clientEmail(r.client_id);
    if (to)
      await sendMail({
        to,
        subject: `Message du nettoyeur — ${r.title}`,
        text: `${text}\n\n${siteUrl()}`,
      }).catch(() => undefined);
  }
  revalidatePath(path);
  return back(path, "ok", "Message envoyé.");
}

export async function cleanerReportProblemAction(
  token: string,
  jobId: string,
  fd: FormData,
) {
  guard(token);
  const path = base(token, `/menage/${jobId}`);
  const { data, error } = await agentClient().rpc("cleaner_report_problem", {
    p_token: token,
    p_job: jobId,
    p_kind: String(fd.get("kind") ?? "autre"),
    p_text: String(fd.get("text") ?? ""),
  });
  if (error) return back(path, "error", agentMessage(error.message));
  const r = data as {
    title: string;
    client_id: string | null;
    name: string;
    label: string;
  };
  if (mailConfigured()) {
    const text = `${r.name} signale un problème : ${r.label}\nMénage : ${r.title}\n\n${String(fd.get("text") ?? "").trim()}\n\nL'anomalie est ouverte dans le CRM (Missions › Problèmes).`;
    await sendMail({
      to: adminTo(),
      subject: `⚠️ Problème signalé — ${r.title}`,
      text,
    }).catch(() => undefined);
    const to = await clientEmail(r.client_id);
    if (to)
      await sendMail({
        to,
        subject: `Problème signalé — ${r.title}`,
        text,
      }).catch(() => undefined);
  }
  revalidatePath(path);
  return back(path, "ok", "Problème signalé. La direction est prévenue.");
}

export async function partnerPostMessageAction(
  token: string,
  jobId: string,
  fd: FormData,
) {
  guard(token);
  const path = `/partenaire/${token}/menage/${jobId}`;
  const body = String(fd.get("body") ?? "").trim();
  if (!body) return back(path, "error", "Écrivez un message.");
  const { data, error } = await agentClient().rpc("partner_post_message", {
    p_secret: token,
    p_job: jobId,
    p_body: body,
  });
  if (error) return back(path, "error", agentMessage(error.message));
  const r = data as {
    title: string;
    cleaner_email: string | null;
    cleaner_name: string | null;
    client: string;
  };
  if (mailConfigured()) {
    const text = `${r.client} a écrit à propos de « ${r.title} » :\n\n${body}\n\nRépondez depuis votre application : ${siteUrl()}/nettoyeur\n\nProClean Empire`;
    if (r.cleaner_email)
      await sendMail({
        to: r.cleaner_email,
        subject: `Message de la conciergerie — ${r.title}`,
        text,
      }).catch(() => undefined);
    await sendMail({
      to: adminTo(),
      subject: `Message de la conciergerie — ${r.title}`,
      text,
    }).catch(() => undefined);
  }
  revalidatePath(path);
  return back(path, "ok", "Message envoyé.");
}

export async function partnerRateAction(
  token: string,
  jobId: string,
  fd: FormData,
) {
  guard(token);
  const path = `/partenaire/${token}/menage/${jobId}`;
  const { error } = await agentClient().rpc("partner_rate_job", {
    p_secret: token,
    p_job: jobId,
    p_rating: Number(fd.get("rating")),
    p_comment: String(fd.get("comment") ?? ""),
  });
  if (error) return back(path, "error", agentMessage(error.message));
  revalidatePath(path);
  return back(path, "ok", "Merci, votre avis est enregistré.");
}

/** Réponse de la direction dans le fil d'un ménage (CRM). */
export async function adminPostMessageAction(jobId: string, fd: FormData) {
  await requireOwner();
  const body = String(fd.get("body") ?? "").trim();
  if (!body) return;
  const db = createClient();
  const { error } = await db.from("cleaning_messages").insert({
    job_id: jobId,
    role: "admin",
    author: "ProClean",
    body: body.slice(0, 1000),
  });
  if (error)
    redirect(
      `/nettoyeurs/messages?error=${encodeURIComponent("Envoi impossible.")}`,
    );
  if (mailConfigured()) {
    const { data: j } = await db
      .from("cleaning_jobs")
      .select("title, cleaner_id")
      .eq("id", jobId)
      .maybeSingle();
    if (j?.cleaner_id) {
      const { data: c } = await db
        .from("cleaners")
        .select("email")
        .eq("id", j.cleaner_id)
        .maybeSingle();
      if (c?.email)
        await sendMail({
          to: c.email as string,
          subject: `Message de ProClean — ${j.title}`,
          text: `ProClean Empire vous a écrit à propos de « ${j.title} » :\n\n${body}\n\nRépondre : ${siteUrl()}/nettoyeur\n\nProClean Empire`,
        }).catch(() => undefined);
    }
  }
  revalidatePath("/nettoyeurs/messages");
}

/** Suppression immédiate du compte depuis l'application (exigée par les stores) : données personnelles effacées, lien révoqué. Les factures et virements déjà faits restent conservés, anonymisés, comme la loi l'impose. */
export async function cleanerDeleteRequestAction(token: string, fd: FormData) {
  guard(token);
  const path = base(token, "/profil");
  if (String(fd.get("confirm") ?? "") !== "1")
    return back(path, "error", "Cochez la case pour confirmer la suppression.");
  const { data, error } = await agentClient().rpc("cleaner_delete_account", {
    p_token: token,
  });
  if (error) return back(path, "error", agentMessage(error.message));
  const o = data as { name: string; email: string };
  if (mailConfigured()) {
    await sendMail({
      to: adminTo(),
      subject: `Compte nettoyeur supprimé — ${o.name}`,
      text: `${o.name} (${o.email}) a supprimé son compte depuis l'application. Ses données personnelles sont effacées ; ses éventuels ménages à venir sont de nouveau ouverts. Rien à faire.`,
    }).catch(() => undefined);
    if (o.email)
      await sendMail({
        to: o.email,
        subject: "Votre compte est supprimé",
        text: `Bonjour,\n\nVotre compte nettoyeur ProClean Empire est supprimé et vos données personnelles sont effacées. Seules les factures et virements déjà faits sont conservés, sans vos coordonnées, aussi longtemps que la loi l'impose.\n\nL'équipe ProClean Empire`,
      }).catch(() => undefined);
  }
  const c = cookies();
  try {
    const v = JSON.parse(c.get("pc_spaces")?.value ?? "null") as {
      email?: string;
      spaces?: { path: string }[];
    } | null;
    const rest = (v?.spaces ?? []).filter((x) => !x.path.endsWith(`/${token}`));
    if (rest.length)
      c.set(
        "pc_spaces",
        JSON.stringify({ email: v?.email ?? "", spaces: rest }),
        {
          httpOnly: true,
          secure: true,
          sameSite: "lax",
          path: "/connexion",
          maxAge: 60 * 86400,
        },
      );
    else c.delete({ name: "pc_spaces", path: "/connexion" });
  } catch {
    c.delete({ name: "pc_spaces", path: "/connexion" });
  }
  redirect("/connexion?bye=1");
}

// ───────────────────────── Conciergeries et propriétaires : comptes, marque, nettoyeurs, calendriers (migration 0104) ─────────────────────────
const P_SIGNUP = "/partenaire/inscription";
const pGuard = (t: string) => {
  if (!isToken(t)) redirect("/connexion");
};
const pAdmin = () => process.env.MAIL_ADMIN ?? "contact@procleanempire.com";

/** Inscription publique d'une conciergerie ou d'un propriétaire : le compte est créé tout de suite, le lien personnel est envoyé par e-mail. Sans tarif fixé par ProClean, aucun ménage n'est publié. */
export async function partnerSignupAction(fd: FormData) {
  if (String(fd.get("website") ?? "") !== "") redirect(`${P_SIGNUP}?ok=1`); // piège anti-robot
  const kind =
    fd.get("kind") === "proprietaire" ? "proprietaire" : "conciergerie";
  const fail = (msg: string): never =>
    redirect(`${P_SIGNUP}?type=${kind}&error=${encodeURIComponent(msg)}`);
  const name = String(fd.get("name") ?? "").trim(),
    email = String(fd.get("email") ?? "")
      .trim()
      .toLowerCase(),
    postal = String(fd.get("postal_code") ?? "").replace(/\s/g, "");
  const siret = String(fd.get("siret") ?? "").replace(/\s/g, "");
  if (name.length < 2 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))
    fail("Indiquez votre nom et une adresse e-mail valide.");
  if (!/^\d{5}$/.test(postal)) fail("Indiquez le code postal (5 chiffres).");
  let verified = false;
  if (kind === "conciergerie") {
    if (!siretValid(siret))
      fail("Le SIRET de votre société doit comporter 14 chiffres valides.");
    const check = await checkSiret(siret);
    if (check.status === "cesse")
      fail("Ce SIRET correspond à une activité cessée.");
    if (check.status === "inconnu")
      fail(
        "Ce SIRET n'existe pas dans l'annuaire officiel des entreprises : vérifiez les chiffres.",
      );
    verified = check.status === "actif";
  }
  const token = randomBytes(32).toString("hex");
  const { data, error } = await automationClient().rpc(
    "automation_partner_register",
    {
      p_secret: automationSecret(),
      p_token_hash: sha(token),
      p: {
        kind,
        name,
        email,
        postal_code: postal,
        siret: kind === "conciergerie" ? siret : "",
        city: String(fd.get("city") ?? ""),
        address: String(fd.get("address") ?? ""),
        phone: String(fd.get("phone") ?? ""),
        contact: String(fd.get("contact") ?? ""),
      },
    },
  );
  if (error) fail(agentMessage(error.message));
  if (data === "deja")
    redirect(
      `/connexion?error=${encodeURIComponent("Un compte existe déjà avec cette adresse e-mail : connectez-vous avec un code reçu par e-mail.")}`,
    );
  const url = `${origin()}/partenaire/${token}`;
  if (mailConfigured()) {
    await sendMail({
      to: email,
      subject: "Bienvenue chez ProClean Empire — votre espace",
      text: `Bonjour,\n\nVotre espace ${kind === "conciergerie" ? "conciergerie" : "propriétaire"} est créé.\n\nVotre lien personnel : ${url}\n\nGardez-le pour vous. Pour revenir plus tard sans lien : ${origin()}/connexion (un code est envoyé à cette adresse).\n\nÉtapes : ajoutez vos logements et reliez leurs calendriers ; ProClean fixe le tarif du ménage, puis les ménages se créent tout seuls à chaque départ.\n\nProClean Empire`,
    }).catch(() => undefined);
    await sendMail({
      to: pAdmin(),
      subject: `Nouveau compte ${kind === "conciergerie" ? "conciergerie" : "propriétaire"} : ${name}`,
      text: `${name} (${email}, ${postal}) vient de créer son espace ${kind}.${kind === "conciergerie" ? ` SIRET ${siret}${verified ? " vérifié dans l'annuaire." : " : annuaire indisponible, à vérifier à la main."}` : ""}\nRien n'est publié tant que vous n'avez pas fixé un tarif de ménage sur ses logements (CRM › Conciergerie).`,
    }).catch(() => undefined);
  }
  cookies().set("partner_welcome", url, {
    httpOnly: true,
    secure: true,
    sameSite: "strict",
    path: P_SIGNUP,
    maxAge: 600,
  });
  // Aucun prix ni carte à l'inscription : le mois d'essai s'active une fois dans l'espace.
  redirect(`${P_SIGNUP}?ok=cree`);
}

/** Marque : nom affiché, couleurs et logo de la conciergerie (PNG, JPEG ou WebP, 300 Ko au plus). */
export async function partnerBrandAction(token: string, fd: FormData) {
  pGuard(token);
  const p: Record<string, unknown> = {
    display_name: String(fd.get("display_name") ?? ""),
    primary_color: String(fd.get("primary_color") ?? ""),
    accent_color: String(fd.get("accent_color") ?? ""),
    remove_logo: fd.get("remove_logo") === "on",
  };
  const f = fd.get("logo");
  if (f instanceof File && f.size > 0) {
    if (!["image/png", "image/jpeg", "image/webp"].includes(f.type))
      pBack(
        token,
        "error",
        "Le logo doit être une image PNG, JPEG ou WebP.",
        "marque",
      );
    if (f.size > 300_000)
      pBack(
        token,
        "error",
        "Le logo est trop lourd (300 Ko au plus).",
        "marque",
      );
    p.logo_b64 = Buffer.from(await f.arrayBuffer()).toString("base64");
    p.logo_type = f.type;
  }
  const { error } = await agentClient().rpc("partner_set_brand", {
    p_secret: token,
    p,
  });
  if (error) pBack(token, "error", agentMessage(error.message), "marque");
  revalidatePath(`/partenaire/${token}`);
  pBack(token, "ok", "Votre marque est enregistrée.", "marque");
}

/** Favori (ménages en priorité) ou bloqué (ne reçoit plus vos ménages). Un blocage prévient ProClean. */
export async function partnerCleanerPrefAction(
  token: string,
  cleaner: string,
  kind: "favorite" | "block",
  on: boolean,
) {
  pGuard(token);
  const { error } = await agentClient().rpc("partner_set_cleaner_pref", {
    p_secret: token,
    p_cleaner: cleaner,
    p_kind: kind,
    p_on: on,
  });
  if (error) pBack(token, "error", agentMessage(error.message), "nettoyeurs");
  if (kind === "block" && on && mailConfigured())
    await sendMail({
      to: pAdmin(),
      subject: "Un client a bloqué un nettoyeur",
      text: `Un espace conciergerie/propriétaire vient de bloquer un nettoyeur (id ${cleaner}).\nIl ne recevra plus les ménages de ce client ; ses ménages déjà acceptés restent à vérifier : CRM › Nettoyeurs.`,
    }).catch(() => undefined);
  revalidatePath(`/partenaire/${token}`);
  pBack(
    token,
    "ok",
    kind === "favorite"
      ? on
        ? "Nettoyeur ajouté à vos favoris : il reçoit vos ménages en priorité."
        : "Favori retiré."
      : on
        ? "Nettoyeur bloqué : il ne recevra plus vos ménages. Ses ménages déjà acceptés restent prévus : prévenez ProClean pour les remplacer."
        : "Nettoyeur débloqué.",
    "nettoyeurs",
  );
}

export async function partnerAddCalendarAction(
  token: string,
  listing: string,
  fd: FormData,
) {
  pGuard(token);
  const c = checkIcalUrl(String(fd.get("ical_url") ?? ""));
  if (!c.ok) pBack(token, "error", c.reason, "calendriers");
  else {
    const { error } = await agentClient().rpc("partner_add_calendar", {
      p_secret: token,
      p_listing: listing,
      p_platform: String(fd.get("platform") ?? "autre"),
      p_url: c.url,
    });
    if (error)
      pBack(token, "error", agentMessage(error.message), "calendriers");
  }
  revalidatePath(`/partenaire/${token}`);
  pBack(
    token,
    "ok",
    "Calendrier relié. Ses réservations arrivent à la prochaine synchronisation (quelques minutes).",
    "calendriers",
  );
}

export async function partnerRemoveCalendarAction(
  token: string,
  calendar: string,
) {
  pGuard(token);
  const { error } = await agentClient().rpc("partner_remove_calendar", {
    p_secret: token,
    p_calendar: calendar,
  });
  if (error) pBack(token, "error", agentMessage(error.message), "calendriers");
  revalidatePath(`/partenaire/${token}`);
  pBack(
    token,
    "ok",
    "Calendrier retiré : ses réservations à venir sont annulées.",
    "calendriers",
  );
}

export async function partnerAddBlockAction(
  token: string,
  listing: string,
  fd: FormData,
) {
  pGuard(token);
  const { data, error } = await agentClient().rpc("partner_add_block", {
    p_secret: token,
    p_listing: listing,
    p_start: String(fd.get("start") ?? ""),
    p_end: String(fd.get("end") ?? ""),
    p_reason: String(fd.get("reason") ?? ""),
  });
  if (error) pBack(token, "error", agentMessage(error.message), "calendriers");
  revalidatePath(`/partenaire/${token}`);
  const n = Number(
    (data as { overlaps_stays?: number } | null)?.overlaps_stays ?? 0,
  );
  pBack(
    token,
    "ok",
    n > 0
      ? `Dates bloquées, mais ${n} réservation(s) existent déjà sur cette période : vérifiez-les.`
      : "Dates bloquées. Elles apparaissent dans les liens d'export dès la prochaine lecture par la plateforme (jusqu'à quelques heures).",
    "calendriers",
  );
}

export async function partnerRemoveBlockAction(token: string, block: string) {
  pGuard(token);
  const { error } = await agentClient().rpc("partner_remove_block", {
    p_secret: token,
    p_block: block,
  });
  if (error) pBack(token, "error", agentMessage(error.message), "calendriers");
  revalidatePath(`/partenaire/${token}`);
  pBack(token, "ok", "Blocage retiré.", "calendriers");
}

/** Crée (ou remplace) le lien d'export d'un logement vers une plateforme. */
export async function partnerFeedAction(
  token: string,
  listing: string,
  platform: string,
  regenerate: boolean,
) {
  pGuard(token);
  const { error } = await agentClient().rpc("partner_feed_link", {
    p_secret: token,
    p_listing: listing,
    p_platform: platform,
    p_regenerate: regenerate,
  });
  if (error) pBack(token, "error", agentMessage(error.message), "calendriers");
  revalidatePath(`/partenaire/${token}`);
  pBack(
    token,
    "ok",
    regenerate
      ? "Nouveau lien créé : l'ancien ne fonctionne plus, recollez le nouveau dans la plateforme."
      : "Lien créé : collez-le dans la plateforme (« importer un calendrier »).",
    "calendriers",
  );
}

// ───────────────────────── Équipe propre de la conciergerie (migration 0106) ─────────────────────────
/** Ajoute un nettoyeur (indépendant ou entreprise) à l'équipe : SIRET contrôlé dans l'annuaire officiel, invitation par e-mail. */
export async function partnerTeamAddAction(token: string, fd: FormData) {
  pGuard(token);
  const kind = fd.get("kind") === "entreprise" ? "entreprise" : "independant";
  const name = String(fd.get("name") ?? "").trim(),
    email = String(fd.get("email") ?? "")
      .trim()
      .toLowerCase(),
    siret = String(fd.get("siret") ?? "").replace(/\s/g, "");
  if (name.length < 2 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))
    pBack(
      token,
      "error",
      "Indiquez le nom et une adresse e-mail valide.",
      "equipe",
    );
  if (!siretValid(siret))
    pBack(
      token,
      "error",
      "Le SIRET doit comporter 14 chiffres valides : il est obligatoire pour toute l'équipe.",
      "equipe",
    );
  const check = await checkSiret(siret);
  if (check.status === "cesse")
    pBack(
      token,
      "error",
      "Ce SIRET correspond à une activité cessée.",
      "equipe",
    );
  if (check.status === "inconnu")
    pBack(
      token,
      "error",
      "Ce SIRET n'existe pas dans l'annuaire officiel des entreprises : vérifiez les chiffres.",
      "equipe",
    );
  const { error } = await agentClient().rpc("partner_team_add", {
    p_secret: token,
    p: {
      kind,
      name,
      email,
      siret,
      phone: String(fd.get("phone") ?? ""),
      siret_verified: check.status === "actif",
    },
  });
  if (error) pBack(token, "error", agentMessage(error.message), "equipe");
  const inviter = (await partnerBilling(token).catch(() => null))?.name ?? "Votre client";
  if (mailConfigured())
    await sendMail({
      to: email,
      subject: "Vous rejoignez une équipe de ménage sur ProClean",
      text: `Bonjour ${name.split(" ")[0]},\n\n${inviter} vous a ajouté(e) à son équipe de ménage sur PCE, l'application de ProClean Empire.\n\nPour recevoir ses ménages : ouvrez ${origin()}/connexion avec cette adresse e-mail, saisissez le code reçu, puis suivez les étapes demandées (vérification d'identité de 2 minutes, et formation si elle est exigée). Vous verrez ensuite ses ménages dans l'application « PCE ».\n\nVous êtes payé(e) directement par ${inviter}.\n\nProClean Empire`,
    }).catch(() => undefined);
  revalidatePath(`/partenaire/${token}`);
  pBack(
    token,
    "ok",
    `${name} est dans votre équipe${check.status === "actif" ? " (SIRET vérifié)" : " (annuaire indisponible : SIRET à confirmer)"}. Une invitation lui a été envoyée.`,
    "equipe",
  );
}

export async function partnerTeamSettingsAction(token: string, fd: FormData) {
  pGuard(token);
  const { error } = await agentClient().rpc("partner_team_settings", {
    p_secret: token,
    p: {
      require_identity: fd.get("require_identity") === "on",
      require_training: fd.get("require_training") === "on",
    },
  });
  if (error) pBack(token, "error", agentMessage(error.message), "equipe");
  revalidatePath(`/partenaire/${token}`);
  pBack(token, "ok", "Règles de vérification enregistrées.", "equipe");
}

export async function partnerTeamStatusAction(
  token: string,
  member: string,
  active: boolean,
) {
  pGuard(token);
  const { error } = await agentClient().rpc("partner_team_status", {
    p_secret: token,
    p_member: member,
    p_active: active,
  });
  if (error) pBack(token, "error", agentMessage(error.message), "equipe");
  revalidatePath(`/partenaire/${token}`);
  pBack(
    token,
    "ok",
    active
      ? "Membre réactivé."
      : "Membre suspendu : il ne reçoit plus vos ménages. Ses ménages déjà acceptés restent à réaffecter.",
    "equipe",
  );
}

export async function partnerTeamListingAction(
  token: string,
  listing: string,
  on: boolean,
) {
  pGuard(token);
  const { error } = await agentClient().rpc("partner_team_listing", {
    p_secret: token,
    p_listing: listing,
    p_on: on,
  });
  if (error) pBack(token, "error", agentMessage(error.message), "equipe");
  revalidatePath(`/partenaire/${token}`);
  pBack(
    token,
    "ok",
    on
      ? "Logement en équipe propre : ses ménages ne vont qu'à votre équipe, ProClean ne les facture ni ne les paie."
      : "Logement remis sur le réseau ProClean.",
    "equipe",
  );
}

export async function partnerTeamDocAddAction(
  token: string,
  member: string,
  fd: FormData,
) {
  pGuard(token);
  const exp = String(fd.get("expires_on") ?? "");
  const { error } = await agentClient().rpc("partner_team_doc_add", {
    p_secret: token,
    p_member: member,
    p_kind: String(fd.get("kind") ?? "autre"),
    p_label: String(fd.get("label") ?? ""),
    p_expires: /^\d{4}-\d{2}-\d{2}$/.test(exp) ? exp : null,
  });
  if (error) pBack(token, "error", agentMessage(error.message), "equipe");
  revalidatePath(`/partenaire/${token}`);
  pBack(
    token,
    "ok",
    "Pièce enregistrée (nature et date d'expiration seulement : aucun document n'est conservé).",
    "equipe",
  );
}

export async function partnerTeamDocRemoveAction(token: string, doc: string) {
  pGuard(token);
  const { error } = await agentClient().rpc("partner_team_doc_remove", {
    p_secret: token,
    p_doc: doc,
  });
  if (error) pBack(token, "error", agentMessage(error.message), "equipe");
  revalidatePath(`/partenaire/${token}`);
  pBack(token, "ok", "Pièce retirée.", "equipe");
}

// ───────────────────────── Propriétaires invités par la conciergerie (migration 0107) ─────────────────────────
export async function ownerLiveAction(token: string): Promise<LiveJob[]> {
  if (!isToken(token)) return [];
  const { data, error } = await agentClient().rpc("partner_owner_live", {
    p_secret: token,
  });
  return error ? [] : ((data ?? []) as LiveJob[]);
}

const ownerMail = (to: string, name: string, brand: string, url: string) =>
  mailConfigured()
    ? sendMail({
        to,
        subject: `${brand} : votre espace propriétaire`,
        text: `Bonjour ${name.split(" ")[0]},\n\n${brand} vous ouvre votre espace propriétaire : vous y suivez en direct les ménages de votre logement, vos arrivées et départs, et le contrôle de chaque ménage.\n\nVotre lien personnel : ${url}\n\nGardez-le pour vous. Pour revenir plus tard : ${origin()}/connexion (un code est envoyé à cette adresse e-mail).\n\n${brand}`,
      }).catch(() => undefined)
    : Promise.resolve();

/** La conciergerie invite un propriétaire : un lien personnel est envoyé par e-mail, son espace est en lecture seule et ne montre que les logements choisis. */
export async function partnerOwnerInviteAction(token: string, fd: FormData) {
  pGuard(token);
  const name = String(fd.get("name") ?? "").trim(),
    email = String(fd.get("email") ?? "")
      .trim()
      .toLowerCase(),
    listings = fd.getAll("listings").map(String);
  if (name.length < 2 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))
    pBack(
      token,
      "error",
      "Indiquez le nom et une adresse e-mail valide.",
      "proprietaires",
    );
  if (!listings.length)
    pBack(token, "error", "Choisissez au moins un logement.", "proprietaires");
  const t = randomBytes(32).toString("hex");
  const c = agentClient();
  const { error } = await c.rpc("partner_owner_invite", {
    p_secret: token,
    p: { name, email, listings },
    p_token_hash: sha(t),
  });
  if (error)
    pBack(token, "error", agentMessage(error.message), "proprietaires");
  const prof = await c.rpc("partner_profile", { p_secret: token });
  await ownerMail(
    email,
    name,
    String(
      (prof.data as { display_name?: string } | null)?.display_name ??
        "Votre conciergerie",
    ),
    `${origin()}/partenaire/${t}`,
  );
  revalidatePath(`/partenaire/${token}`);
  pBack(
    token,
    "ok",
    `${name} est invité(e) : son lien personnel lui a été envoyé par e-mail.`,
    "proprietaires",
  );
}

export async function partnerOwnerListingsAction(
  token: string,
  owner: string,
  fd: FormData,
) {
  pGuard(token);
  const { error } = await agentClient().rpc("partner_owner_set_listings", {
    p_secret: token,
    p_owner: owner,
    p_listings: fd.getAll("listings").map(String),
  });
  if (error)
    pBack(token, "error", agentMessage(error.message), "proprietaires");
  revalidatePath(`/partenaire/${token}`);
  pBack(token, "ok", "Logements du propriétaire mis à jour.", "proprietaires");
}

export async function partnerOwnerActiveAction(
  token: string,
  owner: string,
  active: boolean,
) {
  pGuard(token);
  const { error } = await agentClient().rpc("partner_owner_active", {
    p_secret: token,
    p_owner: owner,
    p_active: active,
  });
  if (error)
    pBack(token, "error", agentMessage(error.message), "proprietaires");
  revalidatePath(`/partenaire/${token}`);
  pBack(
    token,
    "ok",
    active ? "Accès rétabli." : "Accès coupé : son lien ne fonctionne plus.",
    "proprietaires",
  );
}

/** Nouveau lien : l'ancien cesse de fonctionner ; le nouveau est envoyé par e-mail au propriétaire. */
export async function partnerOwnerNewLinkAction(token: string, owner: string) {
  pGuard(token);
  const c = agentClient();
  const list = await c.rpc("partner_owners", { p_secret: token });
  const o = (
    (
      list.data as {
        owners?: { id: string; name: string; email: string }[];
      } | null
    )?.owners ?? []
  ).find((x) => x.id === owner);
  if (!o)
    pBack(
      token,
      "error",
      "Ce propriétaire n'est pas le vôtre.",
      "proprietaires",
    );
  else {
    const t = randomBytes(32).toString("hex");
    const { error } = await c.rpc("partner_owner_new_link", {
      p_secret: token,
      p_owner: owner,
      p_token_hash: sha(t),
    });
    if (error)
      pBack(token, "error", agentMessage(error.message), "proprietaires");
    const prof = await c.rpc("partner_profile", { p_secret: token });
    await ownerMail(
      o.email,
      o.name,
      String(
        (prof.data as { display_name?: string } | null)?.display_name ??
          "Votre conciergerie",
      ),
      `${origin()}/partenaire/${t}`,
    );
  }
  revalidatePath(`/partenaire/${token}`);
  pBack(
    token,
    "ok",
    "Nouveau lien envoyé par e-mail : l'ancien ne fonctionne plus.",
    "proprietaires",
  );
}

// ───────────────────────── Partenaire de linge de la conciergerie (migration 0108) ─────────────────────────
export async function partnerLaundrySaveAction(
  token: string,
  id: string | null,
  fd: FormData,
) {
  pGuard(token);
  const f = (k: string) => String(fd.get(k) ?? "");
  const { error } = await agentClient().rpc("partner_laundry_save", {
    p_secret: token,
    p_id: id,
    p: {
      name: f("name"),
      kind: f("kind"),
      address: f("address"),
      postal_code: f("postal_code").replace(/\s/g, ""),
      city: f("city"),
      phone: f("phone"),
      email: f("email"),
      hours: f("hours"),
      notes: f("notes"),
      turnaround_days: f("turnaround_days") || "2",
    },
  });
  if (error) pBack(token, "error", agentMessage(error.message), "linge");
  revalidatePath(`/partenaire/${token}`);
  pBack(
    token,
    "ok",
    id
      ? "Partenaire de linge enregistré."
      : "Partenaire de linge ajouté : le planning du linge se calcule à chaque départ.",
    "linge",
  );
}

export async function partnerLaundryDeleteAction(token: string, id: string) {
  pGuard(token);
  const { error } = await agentClient().rpc("partner_laundry_delete", {
    p_secret: token,
    p_id: id,
  });
  if (error) pBack(token, "error", agentMessage(error.message), "linge");
  revalidatePath(`/partenaire/${token}`);
  pBack(token, "ok", "Partenaire retiré.", "linge");
}

export async function partnerListingLaundryAction(
  token: string,
  listing: string,
  fd: FormData,
) {
  pGuard(token);
  const v = String(fd.get("laundry") ?? "");
  const { error } = await agentClient().rpc("partner_listing_laundry", {
    p_secret: token,
    p_listing: listing,
    p_laundry: v || null,
  });
  if (error) pBack(token, "error", agentMessage(error.message), "linge");
  revalidatePath(`/partenaire/${token}`);
  pBack(token, "ok", "Partenaire du logement enregistré.", "linge");
}

/** Envoie au partenaire de linge le planning des 14 prochains jours (dépôts et retours). Action volontaire de la conciergerie. */
export async function partnerLaundrySendAction(token: string, laundry: string) {
  pGuard(token);
  const c = agentClient();
  const [l, plan, prof] = await Promise.all([
    c.rpc("partner_laundry", { p_secret: token }),
    c.rpc("partner_laundry_plan", { p_secret: token, p_days: 14 }),
    c.rpc("partner_profile", { p_secret: token }),
  ]);
  const partner = (
    (
      l.data as {
        partners?: { id: string; name: string; email: string | null }[];
      } | null
    )?.partners ?? []
  ).find((x) => x.id === laundry);
  if (!partner?.email)
    pBack(
      token,
      "error",
      "Ce partenaire n'a pas d'adresse e-mail : ajoutez-la d'abord.",
      "linge",
    );
  const brand = String(
    (prof.data as { display_name?: string } | null)?.display_name ??
      "Votre conciergerie",
  );
  const fr = (d: string) =>
    new Date(`${d}T12:00:00Z`).toLocaleDateString("fr-FR", {
      weekday: "long",
      day: "numeric",
      month: "long",
      timeZone: "UTC",
    });
  const rows = (
    (plan.data ?? []) as {
      listing: string;
      out: string;
      back_by: string | null;
      drop_by: string | null;
      partner_id: string | null;
      per_stay: number | null;
    }[]
  ).filter((x) => x.partner_id === laundry);
  if (!rows.length)
    pBack(
      token,
      "error",
      "Aucun passage de linge prévu dans les 14 prochains jours pour ce partenaire.",
      "linge",
    );
  const lines = rows.map(
    (x) =>
      `• ${x.listing} : linge sale disponible le ${fr(x.out)}${x.per_stay ? ` (${x.per_stay} parure${x.per_stay > 1 ? "s" : ""})` : ""}${x.drop_by ? `, à nous déposer au plus tard le ${fr(x.drop_by)}` : ""}${x.back_by ? `, linge propre à récupérer avant le ${fr(x.back_by)}` : ""}.`,
  );
  if (mailConfigured())
    await sendMail({
      to: partner!.email!,
      subject: `${brand} : planning du linge des 14 prochains jours`,
      text: `Bonjour,\n\nVoici le planning du linge de ${brand} :\n\n${lines.join("\n")}\n\nMerci de nous confirmer par retour si un délai ne peut pas être tenu.\n\n${brand}`,
    }).catch(() => undefined);
  pBack(token, "ok", `Planning envoyé à ${partner!.name}.`, "linge");
}

// ───────────────────────── Abonnement (migration 0110) : 1 mois d'essai avec carte, puis 99 € TTC par mois ou l'année en une fois ─────────────────────────
const aboBack = (token: string, msg: string): never => redirect(`/partenaire/${token}?abo_error=${encodeURIComponent(msg)}`);

/** Démarre l'essai (ou reprend l'abonnement) : envoie vers la page de paiement sécurisée de Stripe. */
export async function partnerCheckoutAction(token: string, fd?: FormData) {
  pGuard(token);
  let url: string | null = null;
  try {
    const b = await partnerBilling(token);
    if (!b) return aboBack(token, "Compte introuvable.");
    url = await createPartnerCheckout(token, b, planOf(fd?.get("formule")));
  } catch (e) {
    console.error("[abonnement] page de paiement", e instanceof Error ? e.message : e);
    return aboBack(token, "Le paiement n'est pas disponible pour le moment. Réessayez dans quelques minutes ou écrivez-nous.");
  }
  redirect(url ?? `/partenaire/${token}`);
}

/** Active le mois d'essai sans carte (application iPhone). La base ne l'accorde qu'une fois ; l'e-mail donne la suite, prix compris. */
export async function partnerTrialAction(token: string) {
  pGuard(token);
  const { data, error } = await agentClient().rpc("partner_trial_start", { p_secret: token });
  if (error) pBack(token, "error", "L'essai n'a pas pu démarrer. Réessayez dans quelques minutes.", "tableau");
  const r = data as { started: boolean; trial_ends_at: string | null };
  if (r.started && mailConfigured()) {
    const b = await partnerBilling(token).catch(() => null);
    const fin = new Date(r.trial_ends_at!).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris", day: "numeric", month: "long", year: "numeric" });
    if (b?.email)
      await sendMail({
        to: b.email,
        subject: "Votre mois d'essai a commencé",
        text: `Bonjour,\n\nVotre mois d'essai est actif jusqu'au ${fin}.\n\nPour continuer ensuite, enregistrez votre carte sur votre espace : ${origin()}/partenaire/${token}\nVous choisissez ${prix(PLANS.mensuel.euros)} TTC par mois, ou ${prix(PLANS.annuel.euros)} TTC pour l'année (${REMISE_ANNUELLE} % de remise). Rien n'est prélevé avant la fin de l'essai. Sans carte, l'espace se met en pause et vos données sont conservées.\n\nProClean Empire`,
      }).catch(() => undefined);
  }
  if (!r.started) pBack(token, "error", "Votre mois d'essai a déjà été utilisé.", "tableau");
  pBack(token, "ok", "Votre mois d'essai est activé. Bienvenue !", "tableau");
}

/** Ouvre l'espace Stripe pour changer de carte, voir les factures ou résilier. */
export async function partnerPortalAction(token: string) {
  pGuard(token);
  let url: string | null = null;
  try {
    const b = await partnerBilling(token);
    if (!b) return aboBack(token, "Compte introuvable.");
    url = await createPartnerPortal(token, b);
  } catch (e) {
    console.error("[abonnement] espace de gestion", e instanceof Error ? e.message : e);
    return aboBack(token, "L'espace de gestion n'est pas disponible pour le moment. Écrivez-nous.");
  }
  redirect(url ?? `/partenaire/${token}`);
}
