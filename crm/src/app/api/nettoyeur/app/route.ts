import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import * as actions from "@/app/actions/nettoyeur";
import { agentClient, agentMessage, isToken } from "@/lib/agent";
import { APP_JAR, isAppAction, readArgs, redirectUrl } from "@/lib/app-actions";
import { syncIdentity, type CleanerIdentity } from "@/lib/identity";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const no = (error: string, status: number) => NextResponse.json({ error }, { status, headers: { "cache-control": "no-store" } });

/**
 * Porte d'entrée de l'application iPhone vers les actions du site : mêmes règles, mêmes e-mails, mêmes contrôles qu'une page du site.
 * Aucun droit de plus : chaque action vérifie elle-même le lien personnel (ou le code, ou le mot de passe) comme sur le site.
 * JSON obligatoire : un formulaire posé sur un autre site ne peut pas appeler cette adresse.
 */
export async function POST(req: Request) {
  if (!(req.headers.get("content-type") ?? "").toLowerCase().startsWith("application/json")) return no("Demande non reconnue.", 415);
  const b = (await req.json().catch(() => null)) as { action?: unknown; args?: unknown; jar?: Record<string, unknown> } | null;
  const args = readArgs(b?.args);
  if (!b || !args) return no("Demande non reconnue.", 400);

  // Lecture du résultat de la vérification d'identité (faite par la page sur le site).
  if (b.action === "identityStatus") {
    const token = String(args[0] ?? "");
    if (!isToken(token)) return no("Lien non valide.", 400);
    const { data, error } = await agentClient().rpc("cleaner_identity", { p_token: token });
    if (error) return no(agentMessage(error.message), 403);
    const c = data as CleanerIdentity;
    const result = c.session_id ? await syncIdentity(c.id, c.session_id).catch(() => c.status) : c.status;
    return NextResponse.json({ result }, { headers: { "cache-control": "no-store" } });
  }
  if (!isAppAction(b.action)) return no("Action inconnue.", 404);

  const jar = cookies();
  for (const k of APP_JAR) { const v = b.jar?.[k]; if (typeof v === "string" && v && v.length < 4000) jar.set(k, v, { httpOnly: true, secure: true, sameSite: "strict", path: "/api/nettoyeur/app", maxAge: 60 }); }
  const out: { result?: unknown; redirect?: string } = {};
  try {
    out.result = (await (actions[b.action] as (...a: unknown[]) => Promise<unknown>)(...args)) ?? null;
  } catch (e) {
    const url = redirectUrl(e);
    if (!url) { console.error("[application]", b.action, (e as Error)?.message); return no("Service momentanément indisponible. Réessayez dans un instant.", 500); }
    out.redirect = url;
  }
  return NextResponse.json({ ...out, jar: Object.fromEntries(APP_JAR.map((k) => [k, jar.get(k)?.value || null])) }, { headers: { "cache-control": "no-store" } });
}
