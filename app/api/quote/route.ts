import { NextRequest, NextResponse } from "next/server";
import { siteConfig } from "@/lib/site";
import { createHmac, randomUUID } from "node:crypto";
import {
  deliverLead,
  deliveryConfigured,
  isDuplicate,
  type Lead,
} from "@/lib/server/lead-delivery";
import { quoteServices } from "@/lib/quote-services";
import { CALLBACK_SERVICE, CALLBACK_TIMES } from "@/lib/callback";

export const dynamic = "force-dynamic";

/** Transmet la demande au CRM (non bloquant — un échec ne bloque pas la réponse au visiteur). */
type CrmResult = { ok: boolean; reference?: string; acknowledgement?: boolean };

async function forwardToCrm(
  lead: Lead,
  details: Array<[string, string]>,
): Promise<CrmResult> {
  const url = process.env.CRM_INBOUND_URL;
  const secret = process.env.CRM_INBOUND_SECRET;
  if (!url || !secret) {
    console.warn(
      "[devis→crm] CRM_INBOUND_URL / CRM_INBOUND_SECRET absents : demande non transmise au CRM",
    );
    return { ok: false };
  }
  try {
    const body = JSON.stringify({ ...lead, details });
    const ts = Math.floor(Date.now() / 1000).toString();
    const sig = createHmac("sha256", secret)
      .update(`${ts}.${body}`)
      .digest("hex");
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-timestamp": ts,
        "x-signature": sig,
      },
      body,
      signal: AbortSignal.timeout(8_000),
    });
    if (!res.ok) {
      console.warn(
        "[devis→crm] Erreur HTTP",
        res.status,
        await res.text().catch(() => ""),
      );
      return { ok: false };
    }
    const json = (await res.json()) as {
      request_number?: string;
      acknowledged?: boolean;
    };
    console.log(
      "[devis→crm] Transmis au CRM",
      JSON.stringify({ id: lead.id, crm_ref: json.request_number }),
    );
    return {
      ok: true,
      reference: json.request_number,
      acknowledgement: json.acknowledged === true,
    };
  } catch (err) {
    console.warn(
      "[devis→crm] Échec de transmission (non bloquant)",
      String(err),
    );
    return { ok: false };
  }
}

/** Transmet la demande au workflow n8n (non bloquant — un échec ne bloque pas la réponse au visiteur). */
async function forwardToN8n(lead: Lead): Promise<void> {
  const N8N_WEBHOOK =
    "https://procleanempire.app.n8n.cloud/webhook/quote-request";
  try {
    const payload = {
      name: lead.name,
      email: lead.email,
      phone: lead.phone,
      company: lead.company,
      address: lead.address,
      postcode: lead.postcode,
      city: lead.city,
      service: lead.service,
      message: lead.comments,
      start_date: lead.startDate,
      request_type: lead.service,
    };
    const res = await fetch(N8N_WEBHOOK, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(8_000),
    });
    if (!res.ok) {
      console.warn(
        "[devis→n8n] Erreur HTTP",
        res.status,
        await res.text().catch(() => ""),
      );
    } else {
      console.log(
        "[devis→n8n] Transmis au workflow n8n",
        JSON.stringify({ id: lead.id }),
      );
    }
  } catch (err) {
    console.warn(
      "[devis→n8n] Échec de transmission (non bloquant)",
      String(err),
    );
  }
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const FAILURE_MESSAGE = `L'envoi automatique n'a pas fonctionné. Envoyez-nous votre demande en un clic ci-dessous (e-mail ou WhatsApp).`;

const SERVICE_LABELS = new Set(quoteServices.map((service) => service.label));
const MIN_FILL_MS = 3_000;
const RATE_LIMIT = { max: 5, windowMs: 10 * 60_000 };
// Limite par adresse IP (au mieux : la mémoire est propre à chaque instance serveur).
const recentByIp = new Map<string, number[]>();

function rateLimited(ip: string) {
  const now = Date.now();
  const hits = (recentByIp.get(ip) ?? []).filter(
    (time) => now - time < RATE_LIMIT.windowMs,
  );
  hits.push(now);
  recentByIp.set(ip, hits);
  if (recentByIp.size > 5_000) recentByIp.clear();
  return hits.length > RATE_LIMIT.max;
}

function sanitize(value: unknown, maxLength = 500): string {
  if (typeof value !== "string") return "";
  return value
    .replace(/[\r\n]+/g, " ")
    .trim()
    .slice(0, maxLength);
}

/**
 * Demande de devis du site → sauvegarde (base Redis Upstash) + e-mail à contact@procleanempire.com
 * + accusé de réception au client (Resend). Voir lib/server/lead-delivery.ts pour les variables Vercel.
 * Sans configuration : transmission directe par le visiteur (e-mail pré-rempli / WhatsApp).
 * Chaque demande est aussi écrite en entier dans les logs Vercel ([devis] …) pour ne jamais la perdre.
 */
export async function POST(request: NextRequest) {
  const ip =
    (request.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() ||
    "inconnue";
  if (rateLimited(ip)) {
    console.warn("[devis] Trop de demandes depuis la même adresse", ip);
    return NextResponse.json(
      {
        error: `Trop de demandes en peu de temps. Merci de réessayer dans quelques minutes ou de nous écrire à ${siteConfig.email}.`,
      },
      { status: 429 },
    );
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Corps de requête invalide." },
      { status: 400 },
    );
  }

  // Demande de rappel (« On vous rappelle ») : prénom et téléphone suffisent.
  const callback = body.kind === "rappel";

  const data = {
    service: callback ? CALLBACK_SERVICE : sanitize(body.service, 120),
    name: sanitize(body.name, 120),
    company: sanitize(body.company, 120),
    phone: sanitize(body.phone, 40),
    email: sanitize(body.email, 200),
    address: sanitize(body.address, 250),
    street: sanitize(body.street, 200),
    postcode: sanitize(body.postcode, 10),
    city: sanitize(body.city, 120),
    startDate: sanitize(body.startDate, 40),
    comments: sanitize(body.comments, 2000),
    sourceUrl: sanitize(body.sourceUrl, 300),
    source: sanitize(body.source, 120) || "Inconnue",
    landingPage: sanitize(body.landingPage, 300),
    referrer: sanitize(body.referrer, 300),
    consent: body.consent === true,
  };

  const details: Array<[string, string]> = [];
  if (body.details && typeof body.details === "object") {
    for (const [key, value] of Object.entries(
      body.details as Record<string, unknown>,
    ).slice(0, 15)) {
      const cleanValue = sanitize(value, 300);
      if (cleanValue) details.push([sanitize(key, 80), cleanValue]);
    }
  }

  if (callback) {
    const time = CALLBACK_TIMES.find((value) => value === body.callbackTime) ?? CALLBACK_TIMES[0];
    details.push(["Quand appeler", time]);
    data.comments = `À rappeler : ${time}`;
  }

  // Anti-spam : champ piège rempli ou formulaire envoyé trop vite → réponse neutre, rien n'est créé.
  // Contenu journalisé quand même : un éventuel faux positif reste récupérable dans les logs.
  const elapsedMs = typeof body.elapsedMs === "number" ? body.elapsedMs : 0;
  if (sanitize(body.website, 200) || elapsedMs < MIN_FILL_MS) {
    console.warn(
      "[devis] Envoi automatique bloqué",
      JSON.stringify({ ip, elapsedMs, trap: Boolean(body.website), ...data }),
    );
    return NextResponse.json({ ok: true });
  }

  const required = callback
    ? (["name", "phone"] as const)
    : (["service", "name", "phone", "email", "city"] as const);
  const missing = required.find((field) => !data[field]);
  if (missing) {
    return NextResponse.json(
      { error: `Champ manquant : ${missing}` },
      { status: 400 },
    );
  }
  if (!callback && !SERVICE_LABELS.has(data.service)) {
    return NextResponse.json(
      { error: "Prestation inconnue : merci de la choisir dans la liste." },
      { status: 400 },
    );
  }
  if (data.name.length < 2) {
    return NextResponse.json(
      { error: "Merci d'indiquer votre nom." },
      { status: 400 },
    );
  }
  if (data.phone.replace(/\D/g, "").length < 9) {
    return NextResponse.json(
      { error: "Numéro de téléphone invalide." },
      { status: 400 },
    );
  }
  if (!callback && !EMAIL_RE.test(data.email)) {
    return NextResponse.json(
      { error: "Adresse e-mail invalide." },
      { status: 400 },
    );
  }
  if (!data.consent) {
    return NextResponse.json(
      { error: "Merci d'accepter d'être recontacté." },
      { status: 400 },
    );
  }

  const lead: Lead = {
    id: `D${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${randomUUID().slice(0, 6).toUpperCase()}`,
    receivedAt: new Date().toISOString(),
    // « rdv » range la demande de rappel dans la colonne « À contacter » du CRM.
    ...(callback ? { type: "rdv" } : {}),
    service: data.service,
    name: data.name,
    company: data.company,
    phone: data.phone,
    email: data.email,
    address: data.address || data.street,
    postcode: data.postcode,
    city: data.city,
    startDate: data.startDate,
    comments: data.comments,
    details,
    source: data.source,
    landingPage: data.landingPage,
    referrer: data.referrer,
    sourceUrl: data.sourceUrl || siteConfig.url,
  };

  // Trace complète de la demande, quoi qu'il arrive ensuite (logs Vercel).
  console.log("[devis] Nouvelle demande reçue", JSON.stringify(lead));

  // Transmission au CRM : on attend la réponse (sur Vercel, un envoi « oublié » en arrière-plan est coupé
  // dès que la réponse part). Un échec n'empêche pas le reste du traitement.
  // Le CRM est le seul endroit où la demande est enregistrée : en cas d'échec, on réessaie une fois
  // (le CRM reconnaît la référence et ne crée pas de doublon).
  let crm = await forwardToCrm(lead, details);
  if (!crm.ok && process.env.CRM_INBOUND_URL && process.env.CRM_INBOUND_SECRET) {
    await new Promise((resolve) => setTimeout(resolve, 1_200));
    crm = await forwardToCrm(lead, details);
    if (!crm.ok) console.error("[devis→crm] ÉCHEC après deux essais — demande à ressaisir depuis ce log", JSON.stringify(lead));
  }

  // Transmission au workflow n8n « Demandes du site » (non bloquant).
  await forwardToN8n(lead);

  const config = deliveryConfigured();
  if (!config.storage && !config.email) {
    if (crm.ok) {
      // La demande est dans le CRM : le visiteur n'a rien à envoyer lui-même.
      return NextResponse.json({
        ok: true,
        reference: crm.reference ?? lead.id,
        acknowledgement: crm.acknowledgement === true,
      });
    }
    // Rien de configuré sur Vercel : le visiteur transmet sa demande en un clic (e-mail pré-rempli ou WhatsApp).
    console.log(
      "[devis] Transmission directe par le visiteur (e-mail / WhatsApp)",
      JSON.stringify({ id: lead.id }),
    );
    return NextResponse.json({ ok: true, handoff: true });
  }

  try {
    if (await isDuplicate(lead)) {
      console.log(
        "[devis] Doublon ignoré (même e-mail et même prestation < 10 min)",
        JSON.stringify({ email: lead.email }),
      );
      return NextResponse.json({ ok: true, duplicate: true });
    }
  } catch (error) {
    console.warn("[devis] Contrôle des doublons impossible", String(error));
  }

  const report = await deliverLead(lead);
  console.log("[devis] Livraison", JSON.stringify({ id: lead.id, ...report }));
  if (report.stored || report.internalEmail || crm.ok) {
    return NextResponse.json({
      ok: true,
      reference: crm.reference ?? lead.id,
      acknowledgement:
        report.clientEmail === true || crm.acknowledgement === true,
    });
  }
  console.error(
    "[devis] ÉCHEC de livraison — demande à ressaisir à la main depuis ce log",
    JSON.stringify(lead),
  );
  return NextResponse.json(
    { error: FAILURE_MESSAGE, code: "ENVOI_IMPOSSIBLE", fallback: true },
    { status: 502 },
  );
}
