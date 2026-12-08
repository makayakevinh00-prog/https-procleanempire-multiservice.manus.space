import { NextResponse } from "next/server";
import {
  agentClient,
  agentMessage,
  isToken,
  type AgentMission,
} from "@/lib/agent";
import { automationClient, automationSecret } from "@/lib/automation/deps";
import { diorAnswer, type Msg, type Profile } from "@/lib/dior";

export const runtime = "nodejs";
export const maxDuration = 40;
export const dynamic = "force-dynamic";

/** Plafond de sécurité : au-delà, Dior se tait (la direction répond). Compte les messages de la direction de la dernière heure. */
const MAX_OWNER_PER_HOUR = 30;

/**
 * Dior répond au dernier message d'un agent resté sans réponse. Appelée par l'application juste après l'envoi.
 * Jeton revérifié par la base ; seules les missions de cette personne sont lues ; la réponse est enregistrée par une fonction protégée
 * par le secret d'automatisation et qui refuse de répondre deux fois au même message.
 */
export async function POST(req: Request) {
  const j = (await req.json().catch(() => null)) as { token?: string } | null;
  const token = String(j?.token ?? "");
  if (!isToken(token))
    return NextResponse.json({ error: "Lien invalide." }, { status: 400 });

  let secret: string;
  try {
    secret = automationSecret();
  } catch {
    return NextResponse.json(
      {
        ok: false,
        replied: false,
        error: "Répondeur non activé sur cet environnement.",
      },
      { status: 503 },
    );
  }

  const sb = agentClient();
  const conv = await sb.rpc("agent_messages", { p_token: token });
  if (conv.error)
    return NextResponse.json(
      { error: agentMessage(conv.error.message) },
      { status: 403 },
    );
  const msgs = (conv.data ?? []) as Msg[];
  const last = msgs[msgs.length - 1];
  if (!last || last.from_owner)
    return NextResponse.json({
      ok: true,
      replied: false,
      reason: "déjà répondu",
    });
  const hourAgo = Date.now() - 3_600_000;
  if (
    msgs.filter((m) => m.from_owner && new Date(m.at).getTime() > hourAgo)
      .length >= MAX_OWNER_PER_HOUR
  )
    return NextResponse.json({
      ok: true,
      replied: false,
      reason: "plafond horaire",
    });

  const [mis, prof] = await Promise.all([
    sb.rpc("agent_missions", { p_token: token }),
    sb.rpc("agent_profile", { p_token: token }),
  ]);
  const missions = ((mis.data as { missions?: AgentMission[] } | null)
    ?.missions ?? []) as AgentMission[];
  const answer = await diorAnswer(
    msgs,
    missions,
    (prof.data ?? null) as Profile,
  );

  const saved = await automationClient().rpc("automation_agent_bot_reply", {
    p_secret: secret,
    p_token: token,
    p_after: last.id,
    p_body: answer.body,
  });
  if (saved.error) {
    console.error("[dior] réponse non enregistrée", {
      message: saved.error.message,
    });
    return NextResponse.json(
      { ok: false, replied: false, error: "Réponse non enregistrée." },
      { status: 502 },
    );
  }
  return NextResponse.json({
    ok: true,
    replied: Boolean(saved.data),
    via: answer.via,
    escalate: answer.escalate,
  });
}
