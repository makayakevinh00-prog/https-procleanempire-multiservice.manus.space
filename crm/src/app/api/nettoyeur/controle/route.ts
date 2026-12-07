import { NextResponse } from "next/server";
import { agentClient, isToken, type CleanerJob } from "@/lib/agent";
import { finishControl } from "@/lib/marketplace/inspect";

export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * Contrôle de fin de ménage lancé par le téléphone APRÈS l'envoi du film, sans que le nettoyeur attende : son écran se met à jour tout seul
 * (validé, à reprendre ou envoyé à la direction). Seulement pour son ménage, tant qu'aucun contrôle n'a eu lieu. Sans effet si déjà fait (relance sans risque).
 */
export async function POST(req: Request) {
  const b = (await req.json().catch(() => null)) as { token?: string; job?: string; latest?: number } | null;
  const token = String(b?.token ?? ""), job = String(b?.job ?? "");
  if (!isToken(token) || !/^[0-9a-f-]{36}$/.test(job)) return NextResponse.json({ error: "Requête invalide." }, { status: 400 });
  const c = agentClient();
  const mine = ((await c.rpc("cleaner_my_jobs", { p_token: token })).data as { jobs: CleanerJob[] } | null)?.jobs ?? [];
  const j = mine.find((x) => x.id === job);
  if (!j || j.status !== "a_verifier") return NextResponse.json({ error: "Ménage introuvable." }, { status: 403 });
  if (j.ai_report) return NextResponse.json({ ok: true, done: true });
  const latest = Math.min(16, Math.max(0, Math.floor(Number(b?.latest) || 0)));
  const { data: ov } = await c.rpc("cleaner_overview", { p_token: token });
  let status: string;
  try { status = await finishControl(job, String((ov as { name?: string } | null)?.name ?? "Un nettoyeur"), { latest: latest || undefined }); }
  catch (e) { console.error("[mission] contrôle de fin impossible :", (e as Error).message); return NextResponse.json({ ok: false, error: "contrôle impossible" }, { status: 500 }); }
  return NextResponse.json({ ok: true, status });
}
