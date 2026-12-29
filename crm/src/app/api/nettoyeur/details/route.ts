import { NextResponse } from "next/server";
import { agentClient, isToken, type CleanerJob } from "@/lib/agent";
import { runDetails } from "@/lib/marketplace/inspect";

export const runtime = "nodejs";
export const maxDuration = 60;

/** Petits détails du film d'arrivée, demandés par l'écran du ménage une fois le relevé affiché. Seulement pour son propre ménage, en cours, et une fois par relevé. */
export async function POST(req: Request) {
  const b = (await req.json().catch(() => null)) as { token?: string; job?: string } | null;
  const token = String(b?.token ?? ""), job = String(b?.job ?? "");
  if (!isToken(token) || !/^[0-9a-f-]{36}$/.test(job)) return NextResponse.json({ error: "Requête invalide." }, { status: 400 });
  const mine = ((await agentClient().rpc("cleaner_my_jobs", { p_token: token })).data as { jobs: CleanerJob[] } | null)?.jobs ?? [];
  const j = mine.find((x) => x.id === job);
  if (!j || j.status !== "acceptee") return NextResponse.json({ error: "Ménage introuvable." }, { status: 403 });
  if (!j.before_report || j.before_report.details) return NextResponse.json({ ok: true });
  let ok = false;
  try { ok = await runDetails(job); } catch (e) { console.error("[mission] détails impossibles :", (e as Error).message); }
  return NextResponse.json({ ok }, { status: ok ? 200 : 503 });
}
