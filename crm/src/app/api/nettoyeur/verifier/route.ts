import { NextResponse } from "next/server";
import { agentClient, isToken, type CleanerJob } from "@/lib/agent";
import { notifyOutcome, runAfterAnalysis, type AfterOutcome } from "@/lib/marketplace/inspect";

export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * Contrôle de fin de ménage par l'IA, lancé en arrière-plan : « J'ai terminé » rend la main tout de suite au nettoyeur,
 * le verdict (validé, à reprendre ou envoyé à la direction) apparaît à l'écran dès qu'il est prêt.
 * Seul le nettoyeur du ménage peut le lancer, et une seule fois (tant qu'aucun compte rendu n'existe).
 */
export async function POST(req: Request) {
  const b = (await req.json().catch(() => null)) as { token?: string; job?: string } | null;
  const token = String(b?.token ?? ""), job = String(b?.job ?? "");
  if (!isToken(token) || !/^[0-9a-f-]{36}$/.test(job)) return NextResponse.json({ error: "Requête invalide." }, { status: 400 });
  const c = agentClient();
  const mine = ((await c.rpc("cleaner_my_jobs", { p_token: token })).data as { jobs: CleanerJob[] } | null)?.jobs ?? [];
  const j = mine.find((x) => x.id === job);
  if (!j || j.status !== "a_verifier") return NextResponse.json({ error: "Ménage introuvable." }, { status: 403 });
  if (j.ai_report) return NextResponse.json({ ok: true, deja: true });
  let o: AfterOutcome = { status: "a_verifier", verdict: "indisponible", summary: "Analyse automatique impossible : erreur du serveur.", by: null, reason: null };
  try { o = await runAfterAnalysis(job); } catch (e) { console.error("[mission] contrôle de fin impossible :", (e as Error).message); }
  const { data: ov } = await c.rpc("cleaner_overview", { p_token: token });
  await notifyOutcome(job, o, String((ov as { name?: string } | null)?.name ?? "Un nettoyeur")).catch(() => undefined);
  return NextResponse.json({ ok: true, status: o.status });
}
