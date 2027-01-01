import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import * as activity from "@/app/actions/activity";
import * as clients from "@/app/actions/clients";
import * as invoices from "@/app/actions/invoices";
import * as manage from "@/app/actions/manage";
import * as messages from "@/app/actions/messages";
import * as missions from "@/app/actions/missions";
import * as objectifs from "@/app/actions/objectifs";
import * as payments from "@/app/actions/payments";
import * as planning from "@/app/actions/planning";
import * as prospection from "@/app/actions/prospection";
import * as sepa from "@/app/actions/sepa";
import * as todo from "@/app/actions/todo";
import * as autoBilling from "@/app/actions/auto-billing";
import * as calendar from "@/app/actions/calendar";
import * as conciergerie from "@/app/actions/conciergerie";
import * as contracts from "@/app/actions/contracts";
import * as inbox from "@/app/actions/inbox";
import * as jarvis from "@/app/actions/jarvis";
import * as live from "@/app/actions/live";
import * as nettoyeur from "@/app/actions/nettoyeur";
import * as nettoyeurs from "@/app/actions/nettoyeurs";
import * as quotes from "@/app/actions/quotes";
import * as requests from "@/app/actions/requests";
import * as services from "@/app/actions/services";
import * as settings from "@/app/actions/settings";
import * as signature from "@/app/actions/signature";
import * as suppliers from "@/app/actions/suppliers";
import * as team from "@/app/actions/team";
import * as veille from "@/app/actions/veille";
import { GET as chercheEntreprise } from "@/app/api/entreprises/route";
import { readArgs, redirectUrl } from "@/lib/app-actions";
import { canRead, getAccess, isOwner } from "@/lib/auth";
import { bearer, CRM_ENVOIS, CRM_UNE_FOIS, crmDocument, crmModuleOf, type CrmDocument, type CrmModule } from "@/lib/crm-app";
import { payLinks } from "@/lib/online-payment";
import { fetchTreasury } from "@/lib/qonto";
import { etatServeur, moisAutomatique } from "@/lib/serveur";
import { createClient } from "@/lib/supabase/server";
import { searchRivals } from "@/lib/veille-api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const FICHIERS: Record<CrmModule, Record<string, unknown>> = { activity, clients, invoices, manage, messages, missions, objectifs, payments, planning, prospection, sepa, todo, "auto-billing": autoBilling, calendar, conciergerie, contracts, inbox, jarvis, live, nettoyeur, nettoyeurs, quotes, requests, services, settings, signature, suppliers, team, veille };
type Lecteur = (req: Request, ctx: { params: any }) => Promise<Response>;
/** Les documents viennent des mêmes fichiers que le site, avec leur propre contrôle des droits ; chargés seulement à la demande. */
const DOCUMENT: Record<CrmDocument, () => Promise<{ GET: Lecteur }>> = {
  facture: () => import("@/app/api/factures/[id]/pdf/route"), devis: () => import("@/app/api/devis/[id]/pdf/route"), contrat: () => import("@/app/api/contrats/[id]/pdf/route"), signature: () => import("@/app/api/signature/[id]/pdf/route"),
  export: () => import("@/app/api/compta/export/route") as any, facturesPdf: () => import("@/app/api/compta/factures-pdf/route") as any, factureNumero: () => import("@/app/api/compta/facture/[number]/route"), justificatif: () => import("@/app/api/compta/justificatif/[id]/route"),
  virements: () => import("@/app/api/nettoyeurs/virements/route") as any, autofacture: () => import("@/app/api/nettoyeurs/factures/[id]/route"),
  modele: () => import("@/app/api/processus/modeles/[type]/route"), processus: () => import("@/app/api/processus/[slug]/route"), contratEntrepreneur: () => import("@/app/api/recrutement/contrat/route") as any
};
const ENVOI: Record<(typeof CRM_ENVOIS)[number], () => Promise<{ POST: (r: Request) => Promise<Response> }>> = { "/api/conciergerie/reference": () => import("@/app/api/conciergerie/reference/route"), "/api/devis/ia": () => import("@/app/api/devis/ia/route") };
/** Lectures que seul le serveur peut faire. Chacune vérifie le droit de la page du CRM qui l'affiche. */
async function lecture(nom: unknown, a: unknown): Promise<Response> {
  const refus = () => json({ error: "Accès refusé." }, 403);
  if (nom === "etat") return json({ result: await etatServeur() });
  if (nom === "mois") { if (!(await canRead("finances"))) return refus(); return /^\d{4}-\d{2}$/.test(String(a)) ? json({ result: await moisAutomatique(String(a)) }) : json({ error: "Mois inconnu." }, 400); }
  if (nom === "tresorerie") {
    if (!(await isOwner())) return refus();
    if (!/^\d{4}-\d{2}-\d{2}T00:00:00Z$/.test(String(a))) return json({ error: "Date inconnue." }, 400);
    try { return json({ result: await fetchTreasury(String(a)) }); } catch (e) { return json({ result: { probleme: (e as Error).message } }); }
  }
  if (nom === "concurrents") {
    if (!(await canRead("veille"))) return refus();
    const o = (a && typeof a === "object" ? a : {}) as Record<string, unknown>;
    return json({ result: await searchRivals({ lieu: String(o.lieu ?? "").slice(0, 20), q: typeof o.q === "string" ? o.q : undefined, staff: o.staff === true, page: Number(o.page) || 1 }) });
  }
  return json({ error: "Lecture inconnue." }, 404);
}
/** Plus gros document transmis en une fois (limite de l'hébergeur). */
const LOURD = 3_200_000;
const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "cache-control": "no-store" } });

/**
 * Porte d'entrée de l'application « PCE Gestion » : les mêmes actions que le CRM, avec le compte de la personne connectée.
 * Le jeton est vérifié par la base, puis chaque action refait ses propres contrôles (patron, ou droit de l'équipe).
 * Les cookies du navigateur ne comptent pas ici : sans jeton dans l'en-tête, la demande est refusée.
 */
export async function POST(req: Request) {
  if (!(req.headers.get("content-type") ?? "").toLowerCase().startsWith("application/json")) return json({ error: "Demande non reconnue." }, 415);
  const jeton = bearer(req.headers.get("authorization"));
  if (!jeton || jeton.reste < 90) return json({ error: "Connexion expirée. Reconnectez-vous." }, 401);
  const b = (await req.json().catch(() => null)) as { action?: unknown; args?: unknown } | null;
  const args = readArgs(b?.args, true);
  if (!b || !args) return json({ error: "Demande non reconnue." }, 400);

  const jar = cookies();
  const efface = () => { for (const c of jar.getAll()) if (c.name.startsWith("sb-")) jar.delete(c.name); };
  efface();
  try {
    // Le jeton de renouvellement reste sur le téléphone : le site n'en a pas besoin et ne le reçoit jamais.
    const { error } = await createClient().auth.setSession({ access_token: jeton.token, refresh_token: "application" });
    if (error) return json({ error: "Connexion expirée. Reconnectez-vous." }, 401);
    const access = await getAccess();
    if (access.kind !== "owner" && access.kind !== "team") return json({ error: "Ce compte n'a pas accès à la gestion." }, 403);

    if (b.action === "payLinks") {
      if (!(await canRead("finances"))) return json({ error: "Accès refusé." }, 403);
      const ids = (Array.isArray(args[0]) ? args[0] : []).filter((x): x is string => typeof x === "string").slice(0, 50);
      return json({ result: await payLinks(createClient(), ids) });
    }
    if (b.action === "serveur") return await lecture(args[0], args[1]);
    if (b.action === "document") {
      const d = crmDocument(args[0]);
      if (!d) return json({ error: "Document inconnu." }, 404);
      let r = await (await DOCUMENT[d.kind]()).GET(new Request(`https://application${String(args[0])}`), { params: d.params });
      // Justificatif : le site renvoie vers un lien temporaire ; l'application reçoit directement le fichier.
      if (d.kind === "justificatif" && r.status >= 300 && r.status < 400) r = await fetch(r.headers.get("location")!, { cache: "no-store" });
      if (!r.ok) return json({ error: (await r.text()).slice(0, 200) || "Document introuvable." }, r.status);
      const octets = Buffer.from(await r.arrayBuffer());
      if (octets.length > LOURD) return json({ error: "Document trop lourd pour l'application : choisissez une période plus courte." }, 413);
      const type = (r.headers.get("content-type") ?? "").split(";")[0]!, ext = ({ "application/pdf": "pdf", "text/csv": "csv", "text/plain": "txt", "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" } as Record<string, string>)[type] ?? "pdf";
      return json({ result: { nom: /filename="([^"]+)"/.exec(r.headers.get("content-disposition") ?? "")?.[1] ?? `document.${ext}`, type, base64: octets.toString("base64") } });
    }
    if (b.action === "envoi") {
      const ou = CRM_ENVOIS.find((x) => x === args[0]);
      if (!ou || !(args[1] instanceof FormData)) return json({ error: "Envoi inconnu." }, 404);
      const r = await (await ENVOI[ou]()).POST(new Request(`https://application${ou}`, { method: "POST", body: args[1] }));
      return json({ result: { status: r.status, corps: await r.json().catch(() => null) } });
    }

    if (b.action === "entreprises") {
      if (!(await canRead("clients"))) return json({ error: "Accès refusé." }, 403);
      const r = await chercheEntreprise(new Request(`https://application/api/entreprises?q=${encodeURIComponent(String(args[0] ?? "").slice(0, 120))}`));
      const v = await r.json();
      return r.ok ? json({ result: v }) : json({ error: v.error }, r.status);
    }

    const ou = crmModuleOf(b.action);
    if (!ou) return json({ error: "Action inconnue." }, 404);
    /** Codes et liens montrés une seule fois : ils partent avec la réponse, jamais dans un cookie. */
    const uneFois = () => { const l = CRM_UNE_FOIS.flatMap((n) => { const v = jar.get(n)?.value; if (!v) return []; jar.delete(n); return [[n, v]]; }); return l.length ? { uneFois: Object.fromEntries(l) } : {}; };
    for (const n of CRM_UNE_FOIS) if (jar.get(n)) jar.delete(n);
    try {
      const result = await (FICHIERS[ou][b.action as string] as (...a: unknown[]) => Promise<unknown>)(...args);
      return json({ result: result ?? null, ...uneFois() });
    } catch (e) {
      const url = redirectUrl(e);
      if (url) return json({ redirect: url, ...uneFois() });
      if ((e as Error)?.message === "ACCES_REFUSE") return json({ error: "Vous n'avez pas le droit de faire cette action." }, 403);
      console.error("[application gestion]", b.action, (e as Error)?.message);
      return json({ error: "Service momentanément indisponible. Vérifiez si l'action a été faite avant de recommencer." }, 500);
    }
  } finally { efface(); }
}
