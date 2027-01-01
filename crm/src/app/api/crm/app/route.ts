import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import * as activity from "@/app/actions/activity";
import * as agentMail from "@/app/actions/agent-mail";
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
import { GET as chercheEntreprise } from "@/app/api/entreprises/route";
import { readArgs, redirectUrl } from "@/lib/app-actions";
import { canRead, getAccess } from "@/lib/auth";
import { bearer, crmDocument, crmModuleOf, type CrmModule } from "@/lib/crm-app";
import { payLinks } from "@/lib/online-payment";
import { buildPdf } from "@/lib/pdf/load";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const FICHIERS: Record<CrmModule, Record<string, unknown>> = { activity, "agent-mail": agentMail, clients, invoices, manage, messages, missions, objectifs, payments, planning, prospection, sepa, todo };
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
  const args = readArgs(b?.args);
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
    if (b.action === "document") {
      const d = crmDocument(args[0]);
      if (!d) return json({ error: "Document inconnu." }, 404);
      if (!(await canRead("finances"))) return json({ error: "Accès refusé." }, 403);
      const r = await buildPdf(d.kind, d.id);
      return r ? json({ result: { nom: r.filename, base64: Buffer.from(r.bytes).toString("base64") } }) : json({ error: "Document introuvable." }, 404);
    }

    if (b.action === "entreprises") {
      if (!(await canRead("clients"))) return json({ error: "Accès refusé." }, 403);
      const r = await chercheEntreprise(new Request(`https://application/api/entreprises?q=${encodeURIComponent(String(args[0] ?? "").slice(0, 120))}`));
      const v = await r.json();
      return r.ok ? json({ result: v }) : json({ error: v.error }, r.status);
    }

    const ou = crmModuleOf(b.action);
    if (!ou) return json({ error: "Action inconnue." }, 404);
    try {
      const result = await (FICHIERS[ou][b.action as string] as (...a: unknown[]) => Promise<unknown>)(...args);
      return json({ result: result ?? null });
    } catch (e) {
      const url = redirectUrl(e);
      if (url) return json({ redirect: url });
      if ((e as Error)?.message === "ACCES_REFUSE") return json({ error: "Vous n'avez pas le droit de faire cette action." }, 403);
      console.error("[application gestion]", b.action, (e as Error)?.message);
      return json({ error: "Service momentanément indisponible. Vérifiez si l'action a été faite avant de recommencer." }, 500);
    }
  } finally { efface(); }
}
