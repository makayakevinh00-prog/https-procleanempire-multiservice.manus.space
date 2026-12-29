import { automationClient, automationSecret } from "@/lib/automation/deps";
import { verifyInbound } from "@/lib/inbound-auth";

export const dynamic = "force-dynamic";

const s = (v: unknown, max = 300) => (typeof v === "string" ? v.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]+/g, " ").trim().slice(0, max) : "");

/**
 * Réception d'e-mails clients (POST JSON : un message ou { messages: [...] }).
 * Chaque message : message_id (unique), from_email, from_name, subject, body, received_at.
 * Authentification : signature HMAC (x-timestamp + x-signature) ou x-inbound-secret, comme les demandes de devis.
 */
export async function POST(req: Request) {
  const raw = await req.text();
  const auth = verifyInbound(req.headers, raw, process.env.INBOUND_SECRET);
  if (!auth.ok) return Response.json({ error: auth.reason }, { status: 401 });
  if (raw.length > 400_000) return Response.json({ error: "Trop volumineux" }, { status: 413 });
  let b: any;
  try { b = JSON.parse(raw); } catch { return Response.json({ error: "JSON invalide" }, { status: 400 }); }
  const list: any[] = Array.isArray(b?.messages) ? b.messages : [b];
  // Refus net plutôt que d'ignorer le surplus en silence.
  if (list.length > 50) return Response.json({ error: "50 messages maximum par envoi" }, { status: 413 });
  let failed = false, invalid = false;
  const out: unknown[] = [];
  for (const m of list) {
    const r = await automationClient().rpc("automation_inbound_email", {
      p_secret: automationSecret(),
      p: { message_id: s(m?.message_id), from_email: s(m?.from_email, 200), from_name: s(m?.from_name, 160), subject: s(m?.subject), body: s(m?.body, 20000), received_at: s(m?.received_at, 40) || null }
    });
    if (!r.error) { out.push(r.data); continue; }
    // Message mal formé : le renvoyer ne servirait à rien. Toute autre panne : l'expéditeur doit réessayer (aucun doublon possible).
    const bad = /MESSAGE_INVALIDE|invalid input syntax|date\/time/i.test(r.error.message);
    if (bad) invalid = true; else failed = true;
    out.push({ error: bad ? "Message invalide" : "Enregistrement impossible" });
  }
  return Response.json({ ok: !failed && !invalid, results: out }, { status: failed ? 502 : invalid ? 422 : 200 });
}
