import { NextResponse } from "next/server";
import { agentClient, agentMessage, isToken } from "@/lib/agent";

export const runtime = "nodejs";
export const maxDuration = 60;
const TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX = 1_500_000, MAX_BATCH = 3_500_000, MAX_FILES = 8; // la limite de corps de requête des fonctions est de 4,5 Mo

/**
 * Reçoit plusieurs captures d'un film EN UNE FOIS et les enregistre l'une après l'autre, dans l'ordre reçu : l'ordre chronologique du film est conservé
 * (des envois parallèles le brouilleraient). Aucune analyse ici : le téléphone la lance ensuite (/api/nettoyeur/analyse ou /controle) et n'attend pas.
 * La base revérifie lien, ménage, jour et taille. En cas d'échec en cours de lot, « saved » dit combien de captures sont enregistrées.
 */
export async function POST(req: Request) {
  const fd = await req.formData().catch(() => null);
  const token = String(fd?.get("token") ?? ""), job = String(fd?.get("job") ?? ""), kind = String(fd?.get("kind") ?? "");
  const files = (fd?.getAll("file") ?? []).filter((f): f is File => f instanceof File);
  if (!isToken(token) || !/^[0-9a-f-]{36}$/.test(job) || (kind !== "avant" && kind !== "apres") || !files.length || files.length > MAX_FILES) return NextResponse.json({ error: "Requête invalide." }, { status: 400 });
  if (files.some((f) => !TYPES.has(f.type))) return NextResponse.json({ error: "Format non accepté (JPEG, PNG ou WebP)." }, { status: 415 });
  if (files.some((f) => f.size > MAX) || files.reduce((n, f) => n + f.size, 0) > MAX_BATCH) return NextResponse.json({ error: "Photos trop lourdes." }, { status: 413 });
  const c = agentClient();
  let saved = 0;
  for (const f of files) {
    const b64 = Buffer.from(await f.arrayBuffer()).toString("base64");
    const { error } = await c.rpc("cleaner_add_photo", { p_token: token, p_job: job, p_kind: kind, p_content_type: f.type, p_data_b64: b64, p_room: null });
    if (error) return NextResponse.json({ error: agentMessage(error.message), saved }, { status: /ACCES_REFUSE/.test(error.message) ? 403 : 422 });
    saved++;
  }
  return NextResponse.json({ ok: true, saved });
}
